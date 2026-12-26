using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;
using System.Xml;
using System.Xml.Linq;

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
        public readonly string PanelDir, OfflineDir;
        public string HtmlPath { get { return Path.Combine(OfflineDir, Html); } }
        public string Version { get { return Build.Version; } }
        public string Expiry { get { return Build.Expiry; } }
        public string Backup { get; private set; }
        public bool Busy { get { return busy(); } }

        public Deployment(string roaming, string localData, string menu, string[] common, Func<bool> running)
        {
            if (new[] { roaming, localData, menu }.Any(p => String.IsNullOrEmpty(p) || !Path.IsPathRooted(p)))
                throw new IOException("无法确认当前用户的安装目录。");
            local = Path.Combine(localData, "Box31");
            programs = menu;
            busy = running;
            PanelDir = Path.Combine(roaming, @"Adobe\CEP\extensions", Id);
            OfflineDir = Path.Combine(localData, @"Programs\Box31");
            otherRoots = common.Concat(new[] { Path.GetDirectoryName(PanelDir) }).Distinct().ToArray();
            using (var data = typeof(Deployment).Assembly.GetManifestResourceStream("payload.zip"))
            {
                using (var hash = SHA256.Create())
                    if (Hex(hash.ComputeHash(data)) != Build.Hash) throw new IOException("安装包损坏，请重新获取。");
                data.Position = 0;
                using (var zip = new ZipArchive(data, ZipArchiveMode.Read))
                    foreach (var e in zip.Entries)
                    {
                        var parts = e.FullName.Split('/');
                        if (parts.Length < 2 || parts.Any(s => s == "" || s == "." || s == ".." ||
                            s.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0))
                            throw new IOException("安装包中有无效路径。");
                        using (var input = e.Open())
                        using (var copy = new MemoryStream())
                        {
                            input.CopyTo(copy);
                            if (parts[0] == "panel") panel.Add(e.FullName.Substring(6), copy.ToArray());
                            else if (e.FullName == "offline/" + Html) offline.Add(Html, copy.ToArray());
                            else throw new IOException("安装包中有未知组件。");
                        }
                    }
            }
            if (!panel.ContainsKey(Manifest) || !panel.ContainsKey("META-INF/signatures.xml") || !offline.ContainsKey(Html))
                throw new IOException("安装包缺少必要的组件。");
        }

        static string Hex(byte[] hash) { return BitConverter.ToString(hash).Replace("-", "").ToLowerInvariant(); }
        static string Digest(byte[] data) { using (var sha = SHA256.Create()) return Hex(sha.ComputeHash(data)); }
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

        static byte[] ShortcutBytes(string html)
        {
            string path = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N") + ".lnk");
            try
            {
                dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
                dynamic link = shell.CreateShortcut(path);
                link.TargetPath = html;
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

        void Plan(bool ai, bool remove, List<Change> changes)
        {
            var folder = ai ? PanelDir : OfflineDir;
            var receipt = Receipt(ai);
            var prefix = ai ? "panel/" : "offline/";
            CheckPath(folder);
            CheckPath(receipt);
            var previous = Read(receipt);
            if (remove && previous == null) throw new IOException("只可卸载此安装程序管理的组件。");
            var hashes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            if (previous != null)
            {
                var lines = Encoding.UTF8.GetString(previous).Split('\n');
                if (new Version(lines[0]) > new Version(Version)) throw new IOException("已安装更新版本，请使用新版安装程序。");
                foreach (var line in lines.Skip(1)) hashes.Add(line.Substring(65), line.Substring(0, 64));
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
                if (node != null && new Version((string)node.Attribute("ExtensionBundleVersion")) > new Version(Version))
                    throw new IOException("已安装更新的面板，不能降级。");
                if (previous == null && File.Exists(Path.Combine(folder, "META-INF/signatures.xml")))
                    throw new IOException("已有其他方式安装的签名面板，请先用原方式卸载。");
            }
            var source = ai ? panel : offline;
            if (!remove)
                foreach (var path in Files(folder))
                {
                    string relative = path.Substring(folder.Length + 1).Replace('\\', '/');
                    if (!source.ContainsKey(relative) || (previous == null && !ai))
                        throw new IOException("安装目录内有其他文件，请先移出后重试。");
                }
            var record = new List<string> { Version };
            var items = new Dictionary<string, byte[]>(source);
            if (!ai) items.Add(Shortcut, remove ? null : ShortcutBytes(HtmlPath));
            foreach (var item in items)
            {
                var path = Path.Combine(item.Key == Shortcut ? programs : folder, item.Key.Replace('/', '\\'));
                CheckPath(path);
                var before = Read(path);
                if (before != null && item.Key == Shortcut && !hashes.ContainsKey(item.Key))
                    throw new IOException("开始菜单中已有同名快捷方式，请先核对。");
                if (remove && before != null && (!hashes.ContainsKey(item.Key) || hashes[item.Key] != Digest(before)))
                    throw new IOException("已安装的文件被修改，为保留改动已取消卸载。");
                if (!remove) record.Add(Digest(item.Value) + " " + item.Key);
                changes.Add(new Change { Path = path, Name = prefix + item.Key, Before = before, After = remove ? null : item.Value });
            }
            changes.Add(new Change { Path = receipt, Name = "install/" + Path.GetFileName(receipt), Before = previous,
                After = remove ? null : Encoding.UTF8.GetBytes(String.Join("\n", record)) });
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

        public void Apply(bool ai, bool html, bool remove)
        {
            Backup = null;
            if (!ai && !html) throw new IOException("请选择要操作的组件。");
            if (ai && Busy) throw new IOException("请先保存工作并退出 Illustrator，然后重试。");
            var changes = new List<Change>();
            if (ai) Plan(true, remove, changes);
            if (html) Plan(false, remove, changes);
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
