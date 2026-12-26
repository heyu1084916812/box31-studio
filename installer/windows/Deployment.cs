using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;
using System.Xml;
using System.Xml.Linq;
using System.Diagnostics;

namespace Box31Setup
{
    // The UI supplies Windows' current-user folders. Tests use a disposable tree.
    public sealed class Deployment
    {
        const string Id = "local.box31.studio";
        const string Manifest = "CSXS/manifest.xml";
        const string Html = "盒型工作台.html";
        const string Shortcut = "盒型工作台（独立版）.lnk";
        readonly string local, programs;
        readonly string[] otherRoots;
        readonly Func<bool> busy;
        readonly Dictionary<string, byte[]> panel = new Dictionary<string, byte[]>();
        readonly Dictionary<string, byte[]> offline = new Dictionary<string, byte[]>();
        public readonly string PanelDir, OfflineDir, UpdatesDir;
        public string Agent { get { return Path.Combine(UpdatesDir, "Box31.exe"); } }
        public bool Automatic { get { return !File.Exists(Path.Combine(UpdatesDir, "paused")); } }
        public string HtmlPath { get { return Path.Combine(OfflineDir, Html); } }
        public string Version { get; private set; }
        public string Expiry { get; private set; }
        public string Backup { get; private set; }
        public bool Busy { get { return busy(); } }

        public static Deployment Current()
        {
            var folders = new[] { "CommonProgramW6432", "CommonProgramFiles", "CommonProgramFiles(x86)" }
                .Select(Environment.GetEnvironmentVariable).Where(p => !String.IsNullOrEmpty(p))
                .Select(p => Path.Combine(p, @"Adobe\CEP\extensions")).ToArray();
            return new Deployment(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                Environment.GetFolderPath(Environment.SpecialFolder.Programs, Environment.SpecialFolderOption.DoNotVerify),
                folders, () => {
                    var processes = Process.GetProcessesByName("Illustrator");
                    foreach (var process in processes) process.Dispose();
                    return processes.Length != 0;
                });
        }

        public Deployment(string roaming, string localData, string menu, string[] common, Func<bool> running)
        {
            if (new[] { roaming, localData, menu }.Any(p => String.IsNullOrEmpty(p) || !Path.IsPathRooted(p)))
                throw new IOException("无法确认当前用户的安装目录。");
            local = Path.Combine(localData, "Box31");
            programs = menu;
            busy = running;
            PanelDir = Path.Combine(roaming, @"Adobe\CEP\extensions", Id);
            UpdatesDir = Path.Combine(roaming, @"Box31\Updates");
            OfflineDir = Path.Combine(localData, @"Programs\Box31");
            otherRoots = common.Concat(new[] { Path.GetDirectoryName(PanelDir) }).Distinct().ToArray();
            using (var data = typeof(Deployment).Assembly.GetManifestResourceStream("payload.zip"))
            {
                using (var hash = SHA256.Create())
                    if (Hex(hash.ComputeHash(data)) != Build.Hash) throw new IOException("安装包损坏，请重新获取。");
                data.Position = 0;
                Load(data, Build.Version, Build.Expiry);
            }
        }

        static bool Safe(string name)
        {
            return name.Split('/').All(s => s.Length > 0 && !s.EndsWith(".") && !s.EndsWith(" ") &&
                s.IndexOfAny(Path.GetInvalidFileNameChars()) < 0 &&
                !System.Text.RegularExpressions.Regex.IsMatch(s, @"^(CON|PRN|AUX|NUL|COM\d|LPT\d)(\.|$)",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase));
        }

        internal void Load(Stream data, string version, string expiry)
        {
            Version = version;
            Expiry = expiry;
            panel.Clear(); offline.Clear();
            long size = 0;
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            using (var zip = new ZipArchive(data, ZipArchiveMode.Read, true))
            {
                if (zip.Entries.Count > 512) throw new IOException("安装包文件过多。");
                foreach (var e in zip.Entries)
                {
                    var parts = e.FullName.Split('/');
                    if (parts.Length < 2 || !Safe(e.FullName) || !names.Add(e.FullName) ||
                        e.Length > 32*1024*1024 || (size += e.Length) > 80*1024*1024)
                        throw new IOException("安装包中有无效路径。");
                    using (var input = e.Open())
                    using (var copy = new MemoryStream())
                    {
                        var buffer = new byte[32768];
                        int n;
                        while ((n = input.Read(buffer,0,buffer.Length)) > 0)
                        {
                            if (copy.Length + n > e.Length) throw new IOException("文件长度错误。");
                            copy.Write(buffer,0,n);
                        }
                        if (copy.Length != e.Length) throw new IOException("文件不完整。");
                        if (parts[0] == "panel") panel.Add(e.FullName.Substring(6), copy.ToArray());
                        else if (e.FullName == "offline/" + Html) offline.Add(Html, copy.ToArray());
                        else throw new IOException("安装包中有未知组件。");
                    }
                }
            }
            if (!panel.ContainsKey(Manifest) || !panel.ContainsKey("META-INF/signatures.xml") || !offline.ContainsKey(Html)
                || !panel.ContainsKey("index.html") || !panel.ContainsKey("host/box.jsx"))
                throw new IOException("安装包缺少必要的组件。");
            using (var stream = new MemoryStream(panel[Manifest]))
            using (var xml = XmlReader.Create(stream,new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null }))
            {
                var node = XElement.Load(xml);
                if ((string)node.Attribute("ExtensionBundleId") != Id ||
                    (string)node.Attribute("ExtensionBundleVersion") != Version ||
                    !node.Descendants("Extension").Any(x => (string)x.Attribute("Id") == Id+".panel" &&
                        (string)x.Attribute("Version") == Version))
                    throw new IOException("扩展标识或版本不匹配。");
            }
        }

        static string Hex(byte[] hash) { return BitConverter.ToString(hash).Replace("-", "").ToLowerInvariant(); }
        internal static string Digest(byte[] data) { using (var sha = SHA256.Create()) return Hex(sha.ComputeHash(data)); }
        string Receipt(bool ai) { return Path.Combine(local, "install", ai ? "panel.txt" : "offline.txt"); }
        public bool Managed(bool ai) { return File.Exists(Receipt(ai)); }
        public bool Existing(bool ai) { return Managed(ai) || Directory.Exists(ai ? PanelDir : OfflineDir); }

        static void CheckPath(string path)
        {
            for (var current = Path.GetFullPath(path); current != null; current = Path.GetDirectoryName(current))
            {
                try
                {
                    if ((File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0)
                        throw new IOException("安装位置含目录链接，请先核对安装位置。");
                }
                catch (FileNotFoundException) { }
                catch (DirectoryNotFoundException) { }
            }
        }

        static XElement ReadManifest(string file)
        {
            if (!File.Exists(file)) return null;
            var settings = new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null };
            using (var reader = XmlReader.Create(file, settings)) return XElement.Load(reader);
        }

        public string Installed(bool ai)
        {
            try
            {
                if (ai)
                {
                    var node = ReadManifest(Path.Combine(PanelDir, Manifest));
                    if (node != null && (string)node.Attribute("ExtensionBundleId") == Id)
                        return (string)node.Attribute("ExtensionBundleVersion");
                }
                if (Managed(ai)) return File.ReadLines(Receipt(ai)).FirstOrDefault();
            }
            catch (Exception) { return null; }
            return null;
        }

        void CheckConflicts()
        {
            foreach (var root in otherRoots.Where(Directory.Exists))
                foreach (var dir in Directory.GetDirectories(root))
                {
                    if (String.Equals(dir, PanelDir, StringComparison.OrdinalIgnoreCase)) continue;
                    if ((File.GetAttributes(dir) & FileAttributes.ReparsePoint) != 0) continue;
                    XElement manifest;
                    try { manifest = ReadManifest(Path.Combine(dir, Manifest)); }
                    catch (XmlException) { continue; }
                    if (manifest != null && (string)manifest.Attribute("ExtensionBundleId") == Id)
                        throw new IOException("其他目录已有盒型工作台。请先用原安装方式移除该副本。");
                }
        }

        static IEnumerable<string> Files(string directory)
        {
            if (!Directory.Exists(directory)) yield break;
            foreach (string entry in Directory.GetFileSystemEntries(directory))
            {
                CheckPath(entry);
                if (Directory.Exists(entry))
                {
                    foreach (var nested in Files(entry)) yield return nested;
                }
                else yield return entry;
            }
        }

        static byte[] ShortcutBytes(string agent)
        {
            string path = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N") + ".lnk");
            try
            {
                dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
                dynamic link = shell.CreateShortcut(path);
                link.TargetPath = agent;
                link.Arguments = "--open";
                link.Description = "在浏览器中打开盒型工作台";
                link.Save();
                return File.ReadAllBytes(path);
            }
            finally { File.Delete(path); }
        }

        sealed class Change
        {
            public string Path, Name;
            public byte[] Before, After;
        }

        static byte[] Read(string path) { return File.Exists(path) ? File.ReadAllBytes(path) : null; }
        static bool Same(byte[] a, byte[] b) { return a == b || (a != null && b != null && a.SequenceEqual(b)); }

        void Plan(bool ai, bool remove, bool updating, List<Change> changes)
        {
            var folder = ai ? PanelDir : OfflineDir;
            var receipt = Receipt(ai);
            var prefix = ai ? "panel/" : "offline/";
            CheckPath(folder);
            CheckPath(receipt);
            var previous = Read(receipt);
            if ((remove || updating) && previous == null) throw new IOException("只可操作此安装程序管理的组件。");
            var hashes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            if (previous != null)
            {
                var lines = Encoding.UTF8.GetString(previous).Split('\n');
                if (!remove && new Version(lines[0]) > new Version(Version)) throw new IOException("已安装更新版本，请使用新版安装程序。");
                foreach (var line in lines.Skip(1))
                {
                    if (line.Length <= 65 || line[64] != ' ' || !Safe(line.Substring(65)) ||
                        (ai && line.Substring(65) == Shortcut) ||
                        (!ai && line.Substring(65) != Shortcut && line.Substring(65) != Html))
                        throw new IOException("安装记录无效。");
                    hashes.Add(line.Substring(65), line.Substring(0, 64));
                }
            }
            if (ai && !remove)
            {
                if (DateTime.UtcNow.Date >= DateTime.ParseExact(Expiry, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture))
                    throw new IOException("测试签名已到期，请使用新版安装包。独立版仍可安装。");
                if (PanelDir.Contains("#")) throw new IOException("用户路径含 #，请改用独立版。");
                CheckConflicts();
            }
            if (ai && Directory.Exists(folder))
            {
                var node = ReadManifest(Path.Combine(folder, Manifest));
                if ((node == null && previous == null) || (node != null &&
                    ((string)node.Attribute("ExtensionBundleId") != Id ||
                    !node.Descendants("Extension").Any(x => (string)x.Attribute("Id") == Id + ".panel"))))
                    throw new IOException("同名目录中有其他内容，已停止操作。");
                if (!remove && node != null && new Version((string)node.Attribute("ExtensionBundleVersion")) > new Version(Version))
                    throw new IOException("已安装更新的面板，不能降级。");
                if (previous == null && File.Exists(Path.Combine(folder, "META-INF/signatures.xml")))
                    throw new IOException("已有其他方式安装的签名面板，请先用原方式卸载。");
            }
            var source = ai ? panel : offline;
            if (!remove)
                foreach (var path in Files(folder))
                {
                    string relative = path.Substring(folder.Length + 1).Replace('\\', '/');
                    if ((!source.ContainsKey(relative) && !hashes.ContainsKey(relative)) || (previous == null && !ai))
                        throw new IOException("安装目录内有其他文件，请先移出后重试。");
                }
            var record = new List<string> { Version };
            var items = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
            if (!remove) foreach (var file in source) items.Add(file.Key, file.Value);
            if (!remove && !ai) items.Add(Shortcut, ShortcutBytes(Agent));
            foreach (var name in hashes.Keys)
                if (!items.ContainsKey(name)) items.Add(name, null);
            foreach (var item in items)
            {
                var path = Path.Combine(item.Key == Shortcut ? programs : folder, item.Key.Replace('/', '\\'));
                CheckPath(path);
                var before = Read(path);
                if (before != null && item.Key == Shortcut && !hashes.ContainsKey(item.Key))
                    throw new IOException("开始菜单中已有同名快捷方式，请先核对。");
                if ((remove || updating || item.Value == null) && before != null &&
                    (!hashes.ContainsKey(item.Key) || hashes[item.Key] != Digest(before)))
                    throw new IOException("已安装的文件被修改，为保留改动已停止操作。");
                if (item.Value != null) record.Add(Digest(item.Value) + " " + item.Key);
                changes.Add(new Change { Path = path, Name = prefix + item.Key, Before = before, After = remove ? null : item.Value });
            }
            changes.Add(new Change { Path = receipt, Name = "install/" + Path.GetFileName(receipt), Before = previous,
                After = remove ? null : Encoding.UTF8.GetBytes(String.Join("\n", record)) });
        }

        internal byte[] Cache(string name)
        {
            var path = Path.Combine(UpdatesDir, name);
            CheckPath(path);
            if (File.Exists(path) && new FileInfo(path).Length > 40*1024*1024)
                throw new IOException("更新缓存过大。");
            return Read(path);
        }

        internal void Cache(string name, byte[] bytes)
        {
            var old = Cache(name);
            if (!Same(old,bytes)) Write(Path.Combine(UpdatesDir,name),old,bytes);
        }

        // Never write into the signed CEP directory while Illustrator is running.
        internal bool StageCatalog()
        {
            if (!panel.ContainsKey("refs.json")) return false;
            var live = Path.Combine(PanelDir,"refs.json");
            if (Same(Read(live),panel["refs.json"]) &&
                Same(Read(Path.Combine(PanelDir,"rigs.json")),panel.ContainsKey("rigs.json") ? panel["rigs.json"] : null))
                return false;
            foreach (var entry in panel.Where(p=>p.Key.EndsWith(".js") || p.Key.EndsWith(".jsx")))
                if (!Same(Read(Path.Combine(PanelDir,entry.Key)),entry.Value)) return false;
            var catalog = "{\"version\":\""+Version+"\",\"refs\":"+Encoding.UTF8.GetString(panel["refs.json"])+
                ",\"rigs\":"+(panel.ContainsKey("rigs.json") ? Encoding.UTF8.GetString(panel["rigs.json"]) : "{}")+"}";
            Cache("catalog.json",Encoding.UTF8.GetBytes(catalog));
            return true;
        }

        void PlanAgent(bool last, bool? automatic, List<Change> changes)
        {
            var exe = Cache("Box31.exe");
            var receipt = Cache("agent.sha256");
            if (exe != null && !Same(receipt,Encoding.ASCII.GetBytes(Digest(exe))))
                throw new IOException("更新程序与安装记录不符，已保留原文件。");
            byte[] next = last ? null : File.ReadAllBytes(typeof(Deployment).Assembly.Location);
            Action<string,byte[]> plan = (name,data) => {
                var old = Cache(name);
                if (!Same(old,data)) changes.Add(new Change { Path = Path.Combine(UpdatesDir,name),
                    Name = "updates/"+name, Before = old, After = data });
            };
            plan("Box31.exe",next);
            plan("agent.sha256",last ? null : Encoding.ASCII.GetBytes(Digest(next)));
            if (last || automatic.HasValue) plan("paused",last || automatic.Value ? null : new byte[]{1});
            if (last || automatic == false)
                foreach (var name in new[]{"status.json","catalog.json","pending.update","pending.zip"}) plan(name,null);
        }

        static void Write(string path, byte[] old, byte[] data)
        {
            CheckPath(path);
            if (!Same(Read(path), old)) throw new IOException("文件在操作期间发生变化，请重试。");
            if (data == null) { File.Delete(path); return; }
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            string tmp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                using (var stream = new FileStream(tmp, FileMode.CreateNew)) stream.Write(data, 0, data.Length);
                if (!Same(Read(tmp), data)) throw new IOException("文件校验失败。");
                if (old == null) File.Move(tmp, path); else File.Replace(tmp, path, null);
            }
            finally { File.Delete(tmp); }
        }

        public void Apply(bool ai, bool html, bool remove, bool? automatic = null)
        {
            ApplyChanges(ai, html, remove, automatic, false);
        }

        internal void ApplyUpdate(bool ai, bool html)
        {
            ApplyChanges(ai, html, false, null, true);
        }

        void ApplyChanges(bool ai, bool html, bool remove, bool? automatic, bool updating)
        {
            Backup = null;
            if (!ai && !html) throw new IOException("请选择要操作的组件。");
            if (ai && Busy) throw new IOException("请先保存工作并退出 Illustrator，然后重试。");
            var changes = new List<Change>();
            if (ai) Plan(true, remove, updating, changes);
            if (html) Plan(false, remove, updating, changes);
            bool last = remove && (ai || !Managed(true)) && (html || !Managed(false));
            if (!updating && (!remove || last)) PlanAgent(last, automatic, changes);
            if (changes.Any(c => c.Before != null))
            {
                Backup = Path.Combine(local, "backups", DateTime.Now.ToString("yyyyMMdd-HHmmss") + "-" + Guid.NewGuid().ToString("N"));
                foreach (var c in changes.Where(c => c.Before != null))
                {
                    var path = Path.Combine(Backup, c.Name);
                    Write(path, null, c.Before);
                    if (!Same(Read(path), c.Before)) throw new IOException("备份校验失败，未改动原文件。");
                }
            }
            if (ai && Busy) throw new IOException("请先保存工作并退出 Illustrator，然后重试。");
            var undo = new Stack<Change>();
            try
            {
                foreach (var c in changes.Where(c => !Same(c.Before, c.After)))
                {
                    if (ai && Busy) throw new IOException("Illustrator 已打开，正在恢复文件。");
                    Write(c.Path, c.Before, c.After);
                    undo.Push(c);
                }
                foreach (var c in changes)
                    if (!Same(Read(c.Path), c.After)) throw new IOException("安装后文件校验失败。");
            }
            catch
            {
                bool failed = false;
                foreach (var c in undo)
                    try { Write(c.Path, c.After, c.Before); } catch { failed = true; }
                CleanEmpty(changes);
                if (failed) throw new IOException("部分文件未能恢复，请核对备份目录。");
                throw;
            }
            if (remove) CleanEmpty(changes);
        }

        void CleanEmpty(List<Change> changes)
        {
            var paths = new HashSet<string>();
            foreach (var c in changes)
                for (string dir = Path.GetDirectoryName(c.Path); dir != null; dir = Path.GetDirectoryName(dir))
                {
                    if (dir != OfflineDir && dir != PanelDir && !dir.StartsWith(PanelDir + "\\")) break;
                    paths.Add(dir);
                }
            foreach (var path in paths.OrderByDescending(s => s.Length))
                try { CheckPath(path); Directory.Delete(path, false); } catch (IOException) { } catch (UnauthorizedAccessException) { }
        }
    }
}
