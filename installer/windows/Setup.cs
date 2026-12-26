using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using Microsoft.Win32;

namespace Box31Setup
{
    public sealed class Wizard
    {
        readonly Deployment install;
        readonly Button action, cancel, manage;
        readonly CheckBox panel, offline;
        readonly TextBlock hint;
        readonly string detected;
        bool working, done, removing;
        public readonly Window Window;
        bool AI { get { return panel.IsChecked == true; } }
        bool HTML { get { return offline.IsChecked == true; } }
        T Find<T>(string id) where T : class { return (T)Window.FindName(id); }
        TextBlock Text(string id) { return Find<TextBlock>(id); }
        static Brush Color(string value) { return (Brush)new BrushConverter().ConvertFromString(value); }

        public Wizard(Deployment deployment, string illustrator, double maxWidth = 552)
        {
            install = deployment;
            detected = illustrator;
            using (var stream = typeof(Wizard).Assembly.GetManifestResourceStream("Setup.xaml"))
                Window = (Window)XamlReader.Load(stream);
            Window.Width = Math.Min(maxWidth, SystemParameters.WorkArea.Width);
            Window.MaxHeight = SystemParameters.WorkArea.Height;
            if (Window.Width < 470)
            {
                Find<FrameworkElement>("Illustration").Visibility = Visibility.Collapsed;
                Grid.SetRow(Find<StackPanel>("Buttons"), 1);
            }
            panel = Find<CheckBox>("PanelChoice");
            offline = Find<CheckBox>("OfflineChoice");
            action = Find<Button>("Action");
            manage = Find<Button>("Manage");
            cancel = Find<Button>("Cancel");
            hint = Text("Hint");
            Text("Subtitle").Text = "版本 " + install.Version + "    ·    Windows 测试版";
            Options(false);
            panel.Click += delegate { Refresh(); };
            offline.Click += delegate { Refresh(); };
            manage.Click += delegate { Options(true); };
            cancel.Click += delegate {
                if (done && HTML && !removing)
                {
                    try { Process.Start(new ProcessStartInfo(install.HtmlPath) { UseShellExecute = true }); }
                    catch (Exception e) { Notice(e.Message, true); }
                }
                else if (removing && !done) Options(false);
                else Window.Close();
            };
            action.Click += delegate { if (done) Window.Close(); else Start(); };
            Window.Closing += (s, e) => e.Cancel = working;
            Window.ContentRendered += delegate { panel.Focus(); };
            Window.PreviewKeyDown += (s, e) => {
                if (e.Key == Key.Escape && !working)
                {
                    if (removing && !done) Options(false); else Window.Close();
                    e.Handled = true;
                }
            };
        }

        public void Options(bool remove)
        {
            removing = remove;
            bool hasAI = install.Managed(true), hasHTML = install.Managed(false);
            panel.IsEnabled = !remove || hasAI;
            offline.IsEnabled = !remove || hasHTML;
            panel.IsChecked = remove ? hasAI : (detected != null || install.Existing(true));
            offline.IsChecked = remove ? hasHTML : (!AI || hasHTML);
            manage.Visibility = !remove && (hasAI || hasHTML) ? Visibility.Visible : Visibility.Collapsed;
            cancel.Content = remove ? "返回" : "取消";
            Text("Heading").Text = remove ? "卸载盒型工作台" : "安装盒型工作台";
            Text("Prompt").Text = remove ? "选择要移除的组件" : "选择要安装的组件";
            string current = install.Installed(true);
            Text("PanelNote").Text = current != null ? "已安装 " + current + "  ·  从 Illustrator 扩展菜单打开" :
                detected != null ? "检测到 Illustrator " + detected + "  ·  新建刀模、取图与同步" :
                "未检测到 Illustrator，可先安装插件";
            Text("OfflineNote").Text = (hasHTML ? "已安装  ·  " : "") + "从开始菜单打开，在浏览器中设计和预览盒型";
            Refresh();
        }

        public void Refresh()
        {
            bool existing = (AI && install.Existing(true)) || (HTML && install.Existing(false));
            action.Content = removing ? "确认卸载" : existing ? "备份并安装" : "立即安装";
            action.IsDefault = !removing;
            action.Background = Color(removing ? "#B52D36" : "#255BE6");
            action.IsEnabled = AI || HTML;
            if (!action.IsEnabled) Notice("请至少选择一个组件。", false);
            else if (AI && install.Busy) Notice("请先保存工作并退出 Illustrator，再点「" + action.Content + "」。", true);
            else if (removing) Notice("仅移除所选组件。保留项目、图稿、偏好设置和备份。", true);
            else if (existing) Notice("先备份已选组件，再安装或修复。未选中的组件保持原样。", false);
            else Notice("仅为当前用户安装。需要卸载时，请再次打开此安装包。", false);
        }

        void Notice(string message, bool warning)
        {
            hint.Foreground = Color(warning ? "#A54A12" : "#53657F");
            hint.Text = message;
        }

        void SetWorking(bool value)
        {
            working = value;
            Find<StackPanel>("Options").IsEnabled = !value;
            action.IsEnabled = cancel.IsEnabled = manage.IsEnabled = !value;
            var progress = Find<ProgressBar>("Progress");
            progress.Visibility = value ? Visibility.Visible : Visibility.Collapsed;
            progress.IsIndeterminate = value;
        }

        async void Start()
        {
            if (working || (!AI && !HTML)) return;
            if (AI && install.Busy) { Refresh(); return; }
            bool ai = AI, html = HTML;
            SetWorking(true);
            Notice(removing ? "正在备份并移除所选组件…" : "正在安装并核对文件…", false);
            try
            {
                await Task.Run(() => install.Apply(ai, html, removing));
                Finish();
            }
            catch (Exception error)
            {
                SetWorking(false);
                Notice(error.Message + (install.Backup == null ? "" : "\n备份位置  " + install.Backup), true);
            }
        }

        public void Finish()
        {
            SetWorking(false);
            done = true;
            Text("Heading").Text = removing ? "卸载完成" : "安装完成";
            Find<StackPanel>("Options").Visibility = manage.Visibility = Visibility.Collapsed;
            var summary = Text("Summary");
            summary.Visibility = Visibility.Visible;
            summary.Text = removing ? "所选组件已移除。已保留项目、图稿和备份。" :
                ((AI ? "打开 Illustrator，在「窗口 → 扩展功能」中选择「盒型工作台」，核对面板底部版本 " + install.Version + "。" : "") +
                 (AI && HTML ? "\n\n" : "") + (HTML ? "在开始菜单中搜索「盒型工作台（独立版）」即可打开。" : ""));
            Notice(install.Backup != null ? "备份位置  " + install.Backup :
                "请保留此安装包，以便以后修复或卸载。", false);
            action.Content = "完成";
            action.Background = Color("#255BE6");
            cancel.Visibility = HTML && !removing ? Visibility.Visible : Visibility.Collapsed;
            cancel.Content = "打开独立版";
            action.Focus();
        }

        static string DetectIllustrator()
        {
            foreach (var p in Process.GetProcessesByName("Illustrator"))
                using (p)
                    try { return p.MainModule.FileVersionInfo.ProductVersion; } catch { return ""; }
            foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
                using (var key = hive.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\Illustrator.exe"))
                {
                    var file = key == null ? null : key.GetValue("") as string;
                    if (file != null && File.Exists(file.Trim('"')))
                        return FileVersionInfo.GetVersionInfo(file.Trim('"')).ProductVersion;
                }
            var adobe = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Adobe");
            if (Directory.Exists(adobe))
                foreach (var dir in Directory.GetDirectories(adobe, "Adobe Illustrator *"))
                {
                    var file = Path.Combine(dir, @"Support Files\Contents\Windows\Illustrator.exe");
                    if (File.Exists(file)) return FileVersionInfo.GetVersionInfo(file).ProductVersion;
                }
            return null;
        }

        [STAThread]
        public static int Main(string[] args)
        {
            bool check = args.Length == 1 && args[0] == "--check";
            if (!check && args.Length > 0) return 2;
            bool first;
            using (var mutex = new Mutex(true, @"Local\Box31Setup.local.box31.studio", out first))
            {
                if (!first)
                {
                    if (!check) MessageBox.Show("请使用已打开的安装窗口。", "盒型工作台");
                    return 3;
                }
                try
                {
                    var folders = new[] { "CommonProgramW6432", "CommonProgramFiles", "CommonProgramFiles(x86)" }
                        .Select(Environment.GetEnvironmentVariable).Where(p => !String.IsNullOrEmpty(p))
                        .Select(p => Path.Combine(p, @"Adobe\CEP\extensions")).ToArray();
                    var install = new Deployment(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                        Environment.GetFolderPath(Environment.SpecialFolder.Programs, Environment.SpecialFolderOption.DoNotVerify), folders,
                        () => Process.GetProcessesByName("Illustrator").Length > 0);
                    var app = new Application();
                    var wizard = new Wizard(install, DetectIllustrator());
                    if (check)
                    {
                        // Smoke-test the production entry point and current-user detection without showing a window.
                        var content = (FrameworkElement)wizard.Window.Content;
                        content.Measure(new Size(wizard.Window.Width - 16, 740));
                        content.Arrange(new Rect(content.DesiredSize));
                        content.UpdateLayout();
                        Console.WriteLine("Box31 " + install.Version + " | Illustrator " + (wizard.detected ?? "not detected")
                            + " | running=" + install.Busy + " | panel=" + (install.Installed(true) ?? "none")
                            + " | enabled=" + wizard.action.IsEnabled);
                        return wizard.action.ActualWidth > 0 ? 0 : 1;
                    }
                    return app.Run(wizard.Window);
                }
                catch (Exception e)
                {
                    if (check) Console.Error.WriteLine(e);
                    else MessageBox.Show(e.GetBaseException().Message, "盒型工作台");
                    return 1;
                }
            }
        }
    }
}
