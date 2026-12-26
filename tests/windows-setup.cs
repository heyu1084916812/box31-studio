// Built alongside the candidate EXE. All writable destinations are below the compiler's temporary directory.
using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Box31Setup;

partial class Test
{
    static void Check(bool ok, string message)
    {
        if (!ok) throw new Exception(message);
    }

    static void Blocked(Action work, string reason)
    {
        try { work(); }
        catch (IOException) { return; }
        throw new Exception("Expected to block " + reason);
    }

    static T Control<T>(Wizard wizard, string name) where T : class
    {
        return (T)wizard.Window.FindName(name);
    }

    static void Snapshot(Wizard wizard, string name, int width = 536, double scale = 1)
    {
        var panel = Control<FrameworkElement>(wizard, "Surface");
        panel.InvalidateMeasure();
        panel.Measure(new Size(width, Double.PositiveInfinity));
        var size = new Size(width, Math.Ceiling(panel.DesiredSize.Height));
        panel.Arrange(new Rect(size)); panel.UpdateLayout();
        var image = new RenderTargetBitmap((int)(width * scale), (int)Math.Ceiling(size.Height * scale),
            96 * scale, 96 * scale, PixelFormats.Pbgra32);
        image.Render(panel);
        var encoder = new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(image));
        using (var stream = File.Create(name + ".png")) encoder.Save(stream);
        var action = Control<Button>(wizard, "Action");
        Check(action.ActualWidth >= 100 && action.Focusable, "primary button size/focus");
        var buttons = Control<StackPanel>(wizard, "Buttons");
        Check(buttons.ActualWidth <= Control<Grid>(wizard, "Footer").ActualWidth, "button row overflow");
    }

    static void Click(Wizard window, string name)
    {
        var button = Control<Button>(window, name);
        Check(button.IsEnabled && button.Visibility == Visibility.Visible, name);
        button.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
    }

    static void Submit(Wizard wizard)
    {
        var scheduler = Dispatcher.CurrentDispatcher;
        SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext(scheduler));
        Click(wizard, "Action");
        var action = Control<Button>(wizard, "Action");
        Check(!action.IsEnabled && !Control<Button>(wizard, "Cancel").IsEnabled, "double-submit protection");
        var timeout = DateTime.UtcNow.AddSeconds(20);
        while (!action.IsEnabled && DateTime.UtcNow < timeout)
        {
            DispatcherFrame frame = new DispatcherFrame();
            scheduler.BeginInvoke(DispatcherPriority.Background, new Action(() => frame.Continue = false));
            Dispatcher.PushFrame(frame);
            Thread.Sleep(10);
        }
        Check((string)action.Content == "完成", Control<TextBlock>(wizard, "Hint").Text);
    }

    static void Run()
    {
        new Application();
        var root = Path.GetFullPath("测试 用户");
        string roaming = Path.Combine(root, "漫游"), local = Path.Combine(root, "本地");
        string menu = Path.Combine(root, "开始菜单"), common = Path.Combine(root, "公共扩展");
        bool busy = false;
        var install = new Deployment(roaming, local, menu, new[] {common}, () => busy);
        var panel = install.PanelDir;
        var html = install.HtmlPath;
        var manifest = Path.Combine(panel, "CSXS", "manifest.xml");
        var link = Path.Combine(menu, "盒型工作台（独立版）.lnk");
        var w = new Wizard(install, "30.0.0");
        Snapshot(w, "fresh");
        Snapshot(w, "scaled", 536, 1.5);
        Snapshot(new Wizard(install, "30.0.0", 326), "narrow", 310);
        var ai = Control<CheckBox>(w, "PanelChoice");
        var offline = Control<CheckBox>(w, "OfflineChoice");
        Check(ai.IsChecked == true && offline.IsChecked == false && ai.Focusable, "default Illustrator choice");
        ai.IsChecked = false; w.Refresh();
        Check(!Control<Button>(w, "Action").IsEnabled, "empty selection");
        Snapshot(w, "empty");
        var only = new Wizard(install, null);
        Check(Control<CheckBox>(only,"OfflineChoice").IsChecked == true, "no host fallback");
        Snapshot(only, "offline");
        Click(new Wizard(install, "30.0.0"), "Cancel");
        Check(!Directory.Exists(root), "opening setup must not write");
        busy = true;
        ai.IsChecked = true; w.Refresh(); Snapshot(w, "busy");
        Blocked(() => install.Apply(true, false, false), "running Illustrator");
        Check(!Directory.Exists(root), "blocked install wrote to disk");
        Submit(only);
        Check(File.Exists(html) && File.Exists(link) && !Directory.Exists(panel), "offline components");
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell", true));
        Check(shell.CreateShortcut(link).TargetPath == install.Agent && shell.CreateShortcut(link).Arguments == "--open"
            && File.Exists(install.Agent), "shortcut target");
        busy = false;
        Submit(w);
        Check(install.Installed(true) == install.Version && File.Exists(Path.Combine(panel, "META-INF/signatures.xml")), "signed panel");
        Snapshot(w, "complete");
        // Give the build a real installed tree to verify with Adobe's tool.
        var verify = new Deployment(Path.GetFullPath("verify"), local + "2", menu + "2", new string[0], () => false);
        verify.Apply(true, true, false);
        var repair = new Wizard(install, "30.0.0");
        Snapshot(repair, "repair");
        Click(repair, "Manage"); Snapshot(repair, "uninstall");
        Click(repair, "Cancel");
        Check((string)Control<Button>(repair, "Action").Content == "备份并安装", "cancel uninstall");
        Click(repair, "Manage");
        Check(install.Managed(true) && install.Managed(false), "both receipts");
        string index = Path.Combine(panel, "index.html");
        var original = File.ReadAllBytes(index);
        File.WriteAllText(index, "edited");
        Blocked(() => install.Apply(true, false, true), "modified content");
        File.Delete(Path.Combine(panel, "host", "box.jsx"));
        install.Apply(true, false, false);
        Check(File.ReadAllBytes(index).SequenceEqual(original) && File.Exists(Path.Combine(panel, "host", "box.jsx")), "repair");
        Check(File.ReadAllText(Path.Combine(install.Backup, "panel", "index.html")) == "edited", "verified backup");
        string userFile = Path.Combine(panel, "用户项目.box31.json");
        File.WriteAllText(userFile, "private");
        Blocked(() => install.Apply(true, false, false), "unknown file");
        Submit(repair);
        Check(File.ReadAllText(userFile) == "private" && !File.Exists(index) && !File.Exists(html)
            && !File.Exists(link) && !install.Managed(true) && !install.Managed(false), "uninstall preservation");
        File.Delete(userFile);
        Blocked(() => install.Apply(true, false, false), "missing identity");
        Directory.Delete(panel, false);
        var other = Path.Combine(common, "duplicate", "CSXS");
        Directory.CreateDirectory(other);
        var duplicate = Path.Combine(other, "manifest.xml");
        File.WriteAllText(duplicate, "<ExtensionManifest ExtensionBundleId='local.box31.studio'/>");
        Blocked(() => install.Apply(true, false, false), "duplicate extension");
        File.Delete(duplicate);
        Directory.CreateDirectory(Path.GetDirectoryName(manifest));
        const string legacy = "<ExtensionManifest ExtensionBundleId='local.box31.studio' ExtensionBundleVersion='1.20.26'>" +
            "<ExtensionList><Extension Id='local.box31.studio.panel'/></ExtensionList></ExtensionManifest>";
        File.WriteAllText(manifest, legacy.Replace("1.20.26", "99.0.0"));
        Blocked(() => install.Apply(true, false, false), "downgrade");
        File.WriteAllText(manifest, legacy);
        install.Apply(true, true, false);
        Check(File.ReadAllText(Path.Combine(install.Backup, "panel", "CSXS", "manifest.xml")) == legacy, "migration backup");
        File.WriteAllText(index, "original panel");
        File.WriteAllText(html, "original offline");
        using (File.Open(html, FileMode.Open, FileAccess.Read, FileShare.Read))
            Blocked(() => install.Apply(true, true, false), "locked file");
        Check(File.ReadAllText(index) == "original panel" && File.ReadAllText(html) == "original offline", "rollback");
        install.Apply(true, true, false);
        install.Apply(true, true, true);
        Check(!Directory.Exists(panel) && !Directory.Exists(install.OfflineDir) && !File.Exists(install.Agent), "clean removal");
        if (File.Exists("Box31.update")) TestUpdates();
        Console.WriteLine("Windows setup: UI, offline shortcut, panel, repair, backup, migration, conflicts, rollback and uninstall OK");
    }

    [STAThread]
    static int Main()
    {
        try { Run(); return 0; }
        catch (Exception e) { Console.Error.WriteLine(e); return 1; }
    }
}
