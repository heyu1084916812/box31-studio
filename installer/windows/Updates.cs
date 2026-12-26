using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

namespace Box31Setup
{
    // The manifest never supplies a command, path, host or download URL.
    public sealed class Updates
    {
        internal const string SetupMutex = @"Local\Box31Setup.local.box31.studio";
        const string AgentMutex = @"Local\Box31Updates.local.box31.studio";
        const string Repository = "heyu1084916812/box31-updates";
        const string Releases = "https://api.github.com/repos/" + Repository + "/releases/";
        const string Latest = Releases+"latest";
        const int MaxManifest = 16384, MaxPackage = 32*1024*1024;
        readonly Deployment app;
        readonly Func<string,int,byte[]> get;
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = MaxManifest };
        public sealed class Release
        {
            public string product, repository, version, expiry, sha256, notes;
            public int size;
        }
        public sealed class Asset
        {
            public long id { get; set; }
            public string name { get; set; }
        }
        public sealed class GitHubRelease
        {
            public string tag_name { get; set; }
            public bool draft { get; set; }
            public bool prerelease { get; set; }
            public Asset[] assets { get; set; }
            public string Address(string name)
            {
                var asset = assets.Single(a=>a.name == name);
                if (asset.id <= 0) throw new InvalidDataException("附件编号无效。");
                return Releases+"assets/"+asset.id.ToString(CultureInfo.InvariantCulture);
            }
        }

        public Updates(Deployment install, Func<string,int,byte[]> download)
        {
            app = install;
            get = download;
        }

        static byte[] Download(string url, int max)
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.SystemDefault;
            var uri = new Uri(url);
            var watch = Stopwatch.StartNew();
            for (int hops=0; hops<6; hops++)
            {
                if (uri.Scheme != "https" || !uri.IsDefaultPort || uri.UserInfo != "" ||
                    !(uri.Host == "api.github.com" || uri.Host == "release-assets.githubusercontent.com" ||
                      uri.Host == "objects.githubusercontent.com" || uri.Host == "github-releases.githubusercontent.com"))
                    throw new IOException("更新地址不受信任。");
                var request = (HttpWebRequest)WebRequest.Create(uri);
                request.AllowAutoRedirect = false;
                request.KeepAlive = false;
                request.Accept = url == Latest ? "application/vnd.github+json" : "application/octet-stream";
                request.UserAgent = "Box31-Update";
                request.Timeout = request.ReadWriteTimeout = 8000;
                request.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
                using (var response = (HttpWebResponse)request.GetResponse())
                {
                    if ((int)response.StatusCode >= 300 && (int)response.StatusCode < 400)
                    {
                        uri = new Uri(uri, response.Headers["Location"]);
                        continue;
                    }
                    if (response.StatusCode != HttpStatusCode.OK || response.ContentLength > max)
                        throw new IOException("无效的更新响应。");
                    using (var input = response.GetResponseStream())
                    using (var data = new MemoryStream())
                    {
                        var buffer = new byte[32768];
                        int n;
                        while ((n = input.Read(buffer,0,buffer.Length)) > 0)
                        {
                            if (data.Length+n > max || watch.Elapsed.TotalSeconds > 35)
                                throw new IOException("更新下载超过限制。");
                            data.Write(buffer,0,n);
                        }
                        return data.ToArray();
                    }
                }
            }
            throw new IOException("更新地址重定向过多。");
        }

        Release Verify(byte[] bytes)
        {
            const int signatureSize = 384;
            if (bytes == null || bytes.Length <= signatureSize || bytes.Length > MaxManifest)
                throw new InvalidDataException("更新清单长度不符。");
            var data = bytes.Skip(signatureSize).ToArray();
            using (var rsa = new RSACryptoServiceProvider(new CspParameters(24) { Flags = CspProviderFlags.CreateEphemeralKey }))
            {
                rsa.PersistKeyInCsp = false;
                rsa.ImportCspBlob(Convert.FromBase64String(Build.PublicKey));
                if (!rsa.VerifyData(data, "SHA256", bytes.Take(signatureSize).ToArray()))
                    throw new InvalidDataException("更新清单验签失败。");
            }
            var r = json.Deserialize<Release>(new UTF8Encoding(false,true).GetString(data));
            if (r.product != "local.box31.studio/1" || r.repository != Repository ||
                !Regex.IsMatch(r.version ?? "", @"\A\d{1,6}\.\d{1,6}\.\d{1,6}\z") ||
                !Regex.IsMatch(r.sha256 ?? "", @"\A[a-f0-9]{64}\z") ||
                r.size <= 0 || r.size > MaxPackage || r.notes == null || r.notes.Length > 600 ||
                DateTime.ParseExact(r.expiry,"yyyy-MM-dd",CultureInfo.InvariantCulture) <= DateTime.UtcNow.Date)
                throw new InvalidDataException("更新清单不兼容或已过期。");
            return r;
        }

        void Status(string state, Release r = null, bool catalog = false)
        {
            app.Cache("status.json", Encoding.UTF8.GetBytes(json.Serialize(new {
                id = Guid.NewGuid().ToString("N"), state, catalog, from = app.Installed(true),
                version = r == null ? null : r.version, notes = r == null ? null : r.notes
            })));
        }

        bool Needs(bool panel, Release r)
        {
            return app.Managed(panel) && new Version(app.Installed(panel)) < new Version(r.version);
        }

        static void Validate(Release r, byte[] bytes)
        {
            if (bytes == null || bytes.Length != r.size || Deployment.Digest(bytes) != r.sha256)
                throw new InvalidDataException("下载不完整或摘要不一致。");
        }

        GitHubRelease LatestRelease()
        {
            const int limit = 512*1024;
            byte[] raw;
            try { raw = get(Latest,limit); }
            catch (WebException e)
            {
                var response = e.Response as HttpWebResponse;
                if (response == null || response.StatusCode != HttpStatusCode.NotFound) throw;
                response.Close();
                return null;
            }
            var parser = new JavaScriptSerializer { MaxJsonLength = limit, RecursionLimit = 20 };
            var latest = parser.Deserialize<GitHubRelease>(Encoding.UTF8.GetString(raw));
            if (latest == null || latest.draft || latest.prerelease || latest.assets == null)
                throw new InvalidDataException("未找到稳定版。");
            return latest;
        }

        Release Manifest(GitHubRelease latest, out byte[] signed)
        {
            signed = get(latest.Address("Box31.update"),MaxManifest);
            var release = Verify(signed);
            if (latest.tag_name != "v"+release.version)
                throw new InvalidDataException("发布标签和签名版本不一致。");
            return release;
        }

        // Developer probe: exercise the production redirect policy and pinned key without installing.
        internal static int Probe()
        {
            try
            {
                var verifier = new Updates(null,Download);
                byte[] signed;
                var latest = verifier.LatestRelease();
                if (latest == null)
                {
                    Console.WriteLine("HTTP 404: no public update at "+Repository);
                    return 4;
                }
                var release = verifier.Manifest(latest,out signed);
                Validate(release,Download(latest.Address("Box31.zip"),release.size));
                Console.WriteLine("Verified Box31 v"+release.version);
                return 0;
            }
            catch (WebException error)
            {
                using (var response = error.Response as HttpWebResponse)
                {
                    if (response != null && response.StatusCode == HttpStatusCode.NotFound)
                    {
                        Console.Error.WriteLine("HTTP 404: release asset missing");
                        return 1;
                    }
                    Console.Error.WriteLine(error.Message);
                }
            }
            catch (Exception error) { Console.Error.WriteLine(error.Message); }
            return 1;
        }

        void Clear()
        {
            app.Cache("pending.update",null);
            app.Cache("pending.zip",null);
            app.Cache("catalog.json",null);
        }

        // The wait callback never closes the host. Only hold the installer mutex while committing.
        public string Check(Func<bool> wait)
        {
            if (!app.Automatic || (!app.Managed(true) && !app.Managed(false))) return "disabled";
            try
            {
                Release r = null;
                byte[] bytes = null;
                Status("checking");
                var cached = app.Cache("pending.update");
                if (cached != null)
                {
                    try
                    {
                        r = Verify(cached);
                        bytes = app.Cache("pending.zip");
                        Validate(r,bytes);
                    }
                    catch (Exception) { r = null; Clear(); }
                }
                if (r == null)
                {
                    byte[] signed;
                    var latest = LatestRelease();
                    if (latest == null) { Status("unpublished"); return "unpublished"; }
                    r = Manifest(latest,out signed);
                    if (!Needs(true,r) && !Needs(false,r)) { Status("current"); return "current"; }
                    Status("downloading",r);
                    bytes = get(latest.Address("Box31.zip"),r.size);
                    Validate(r,bytes);
                    app.Cache("pending.zip",bytes);
                    app.Cache("pending.update",signed);
                }
                if (!Needs(true,r) && !Needs(false,r)) { Clear(); Status("current"); return "current"; }
                using (var stream = new MemoryStream(bytes,false)) app.Load(stream,r.version,r.expiry);
                if (Needs(true,r) && app.Busy)
                {
                    Status("ready",r,app.StageCatalog());
                    while (app.Busy) if (!wait() || !app.Automatic || !app.Managed(true)) return "ready";
                }
                bool first;
                using (var gate = new Mutex(true,SetupMutex,out first))
                {
                    if (!first || !app.Automatic) return "deferred";
                    bool panel = Needs(true,r), html = Needs(false,r);
                    if (panel || html) app.ApplyUpdate(panel,html);
                    Clear();
                    Status("installed",r);
                    return "installed";
                }
            }
            catch (WebException error)
            {
                if (error.Response != null) error.Response.Close();
                Status("offline");
                return "offline";
            }
            catch (Exception) { Status("error"); return "error"; }
        }

        internal static int Launch(bool offline)
        {
            try
            {
                var install = Deployment.Current();
                if (!String.Equals(Path.GetFullPath(typeof(Updates).Assembly.Location),install.Agent,StringComparison.OrdinalIgnoreCase)
                    || !install.Managed(!offline)) return 2;
                if (offline) Process.Start(new ProcessStartInfo(install.HtmlPath) { UseShellExecute = true });
                if (!install.Automatic) return 0;
                bool first;
                using (var mutex = new Mutex(true,AgentMutex,out first))
                {
                    if (!first) return 0;
                    var updater = new Updates(install,Download);
                    updater.Check(() => {
                        Thread.Sleep(1500);
                        Mutex setup;
                        if (!Mutex.TryOpenExisting(SetupMutex,out setup)) return true;
                        setup.Dispose();
                        return false;
                    });
                }
                return 0;
            }
            catch (Exception) { return 1; }
        }
    }
}
