using System;
using System.Drawing;
using System.Threading;
using System.Windows.Forms;

class TrayHost {
    static void Send(string line) {
        try { Console.WriteLine(line); Console.Out.Flush(); }
        catch { Application.Exit(); }
    }

    [STAThread]
    static void Main(string[] args) {
        bool test = args.Length == 1 && args[0] == "--self-test";
        Application.EnableVisualStyles();
        using (var menu = new ContextMenuStrip())
        using (var icon = new NotifyIcon())
        using (var dispatcher = new Control()) {
            dispatcher.CreateControl();
            icon.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application;
            icon.Text = "AutoEnglish Copilot";
            icon.ContextMenuStrip = menu;
            icon.MouseDoubleClick += delegate(object sender, MouseEventArgs e) {
                if (e.Button == MouseButtons.Left) Send("open");
            };
            icon.BalloonTipClicked += delegate { Send("open"); };
            var open = menu.Items.Add("打开主界面", null, delegate { Send("open"); });
            var stop = menu.Items.Add("停止任务", null, delegate { Send("stop"); });
            stop.Enabled = false;
            var notify = new ToolStripMenuItem("任务通知") { Checked = true, CheckOnClick = true };
            menu.Items.Add(notify);
            var quit = menu.Items.Add("退出程序", null, delegate { Send("exit"); });
            icon.Visible = !test;
            Action<string> handle = delegate(string cmd) {
                if (cmd == null) { Application.ExitThread(); return; }
                if (cmd == "run" || cmd == "idle") {
                    stop.Enabled = cmd == "run";
                    quit.Enabled = !stop.Enabled;
                    icon.Text = stop.Enabled ? "AutoEnglish Copilot · 运行中" : "AutoEnglish Copilot";
                }
                if (test && cmd == "click") {
                    open.PerformClick();
                    if (stop.Enabled) stop.PerformClick();
                    if (quit.Enabled) quit.PerformClick();
                }
                string message = cmd == "busy" ? "当前操作尚未结束，请稍后退出。" :
                    cmd == "manual" ? "有任务需要手动处理，请打开主界面查看。" :
                    cmd == "end" ? "本次运行已结束，请在主界面核对进度。" : null;
                if (message != null && (notify.Checked || cmd == "busy")) {
                    if (test) Send(cmd);
                    else icon.ShowBalloonTip(5000, "AutoEnglish Copilot", message, ToolTipIcon.Info);
                }
            };
            var reader = new Thread(delegate() {
                try {
                    string line;
                    while ((line = Console.ReadLine()) != null) dispatcher.Invoke(handle, new object[]{line});
                } catch { }
                try { dispatcher.BeginInvoke(handle, new object[]{null}); } catch { }
            });
            reader.IsBackground = true;
            reader.Start();
            try { Application.Run(); }
            finally { icon.Visible = false; }
        }
    }
}
