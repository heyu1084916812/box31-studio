using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using Box31Setup;

partial class Test
{
    static string Hash(string file)
    {
        using (var sha = SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(File.ReadAllBytes(file))).Replace("-","").ToLowerInvariant();
    }

    // Synthetic predecessor in a temporary profile, including matching receipts.
    static void Predecessor(Deployment app, string local, bool panel, string version)
    {
        var record = Path.Combine(local,"Box31","install",panel ? "panel.txt" : "offline.txt");
        var lines = File.ReadAllLines(record);
        lines[0] = version;
        for (int i=1; i<lines.Length; i++)
        {
            var name = lines[i].Substring(65);
            if (name.EndsWith(".lnk")) continue;
            var file = Path.Combine(panel ? app.PanelDir : app.OfflineDir,name);
            if (name == "CSXS/manifest.xml") File.WriteAllText(file,File.ReadAllText(file).Replace(app.Version,version));
            if (name == "refs.json") File.WriteAllText(file,"[]");
            if (!panel) File.WriteAllText(file,"prior");
            lines[i] = Hash(file)+" "+name;
        }
        File.WriteAllText(record,String.Join("\n",lines));
    }

    static void TestUpdates()
    {
        var root = Path.GetFullPath("模拟升级");
        var local = root+" 本地";
        var signed = File.ReadAllBytes("Box31.update");
        var zip = File.ReadAllBytes("payload.zip");
        int calls = 0;
        bool busy = false;
        var app = new Deployment(root,local,root+" 菜单",new string[0],()=>busy);
        var known = app.Version;
        const string prefix = "https://api.github.com/repos/heyu1084916812/box31-studio/releases/";
        string metadata = "{\"tag_name\":\"v"+known+"\",\"assets\":[{\"name\":\"Box31.update\",\"id\":8888}," +
            "{\"name\":\"Box31.zip\",\"id\":9999,\"url\":\"https://example.invalid\"}]}";
        Func<string,int,byte[]> github = (url,limit) => {
            calls++;
            if (url==prefix+"latest") return System.Text.Encoding.UTF8.GetBytes(metadata);
            if (url==prefix+"assets/8888" && signed.Length<=limit) return signed;
            if (url==prefix+"assets/9999" && zip.Length==limit) return zip;
            throw new Exception("unexpected release request");
        };
        var updater = new Updates(app,github);
        Func<bool> noWait = () => { throw new Exception("unexpected host wait"); };
        Check(updater.Check(noWait)=="disabled" && calls==0,"no installation");
        app.Apply(false,true,false,false);
        Check(updater.Check(noWait)=="disabled" && calls==0,"opt out");
        app.Apply(false,true,false,true);
        Check(updater.Check(noWait)=="current" && calls==2,"same version, no payload");
        Predecessor(app,local,false,"99.0.0");
        Check(updater.Check(noWait)=="current" && calls==4 && app.Installed(false)=="99.0.0","prevent downgrade");
        Predecessor(app,local,false,"1.0.0");
        busy = true;
        Check(updater.Check(noWait)=="installed" && app.Installed(false)==known && !app.Managed(true),"offline only");
        busy = false;
        app.Apply(true,false,false);
        Predecessor(app,local,true,"1.0.0");
        Predecessor(app,local,false,"1.0.0");
        Check(new Updates(app,(url,n)=>{throw new WebException();}).Check(noWait)=="offline","no network");
        var stable = metadata;
        metadata = stable.Replace(known,"9.0.0");
        Check(updater.Check(noWait)=="error","mismatched tag");
        metadata = stable.Replace("\"assets\"","\"prerelease\":true,\"assets\"");
        Check(updater.Check(noWait)=="error","prerelease blocked");
        metadata = stable;
        int before = calls;
        signed[1] ^= 1;
        Check(updater.Check(noWait)=="error" && calls==before+2,"bad manifest signature");
        signed[1] ^= 1;
        zip[42] ^= 1;
        Check(updater.Check(noWait)=="error" && app.Installed(true)=="1.0.0","bad package hash");
        zip[42] ^= 1;
        busy = true;
        var status = Path.Combine(app.UpdatesDir,"status.json");
        Check(updater.Check(()=>false)=="ready" && File.ReadAllText(status).Contains("ready")
            && app.Installed(true)=="1.0.0" && File.ReadAllText(app.HtmlPath)=="prior","defer both");
        if (File.Exists(Path.Combine(app.PanelDir,"refs.json")))
            Check(File.Exists(Path.Combine(app.UpdatesDir,"catalog.json")),"compatible hot data");
        var cache = Path.Combine(app.UpdatesDir,"pending.zip");
        File.WriteAllText(cache,"tampered");
        Check(new Updates(app,(url,n)=>{throw new WebException();}).Check(noWait)=="offline"
            && app.Installed(true)=="1.0.0","revalidate cached update");
        Check(updater.Check(()=>false)=="ready","resume");
        before = calls;
        var index = Path.Combine(app.PanelDir,"index.html");
        var original = File.ReadAllBytes(index);
        File.WriteAllText(index,"modified");
        Check(updater.Check(()=>{busy=false;return true;})=="error" && File.ReadAllText(index)=="modified","preserve edits");
        File.WriteAllBytes(index,original);
        using (File.Open(app.HtmlPath,FileMode.Open,FileAccess.Read,FileShare.Read))
            Check(updater.Check(noWait)=="error" && app.Installed(true)=="1.0.0" &&
                File.ReadAllText(app.HtmlPath)=="prior","rollback both components");
        busy = true;
        Check(updater.Check(()=>{busy=false;return true;})=="installed" && calls==before &&
            app.Installed(true)==known && app.Installed(false)==known && !File.Exists(cache),"offline resume after host exit");
        Check(File.Exists(Path.Combine(app.Backup,"panel","index.html")),"update backup");
        app.Apply(true,false,true);
        Check(File.Exists(app.Agent) && app.Managed(false),"shared updater survives partial removal");
        app.Apply(false,true,true);
        Check(!File.Exists(app.Agent) && !File.Exists(status),"last removal cleans up updater");
        Console.WriteLine("Signed updates: simulated GitHub, pause, offline, rollback, downgrade, signature, hash, hot data, wait, resume and uninstall OK");
    }
}
