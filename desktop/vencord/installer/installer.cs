// Discord Translate - one-click Vencord SETUP (Vencord + standalone DiscordTranslate userplugin).
// Compiles with .NET Framework csc.exe (C# 5). Payload (Vencord dist + VencordInstallerCli.exe) is embedded.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using System.Drawing;
using System.Web.Script.Serialization;

namespace VencordTranslateSetup
{
    public class SetupForm : Form
    {
        private TextBox logBox;
        private Button actionBtn;
        private Label statusLbl;
        private bool done = false;
        private readonly bool autoMode;
        private readonly string logFile = Path.Combine(Path.GetTempPath(), "VencordTranslate-Setup.log");

        public SetupForm(bool autoStart)
        {
            autoMode = autoStart;
            Text = "Discord Translate for Vencord - установка";
            ClientSize = new Size(604, 384);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = false;
            Font = new Font("Segoe UI", 9F);

            statusLbl = new Label();
            statusLbl.Text = "Нажмите «Установить»: будет установлен Vencord со встроенным переводчиком DiscordTranslate (Vencord ставится/обновляется с нашим плагином).";
            statusLbl.SetBounds(12, 10, 580, 42);
            Controls.Add(statusLbl);

            logBox = new TextBox();
            logBox.Multiline = true;
            logBox.ReadOnly = true;
            logBox.ScrollBars = ScrollBars.Vertical;
            logBox.SetBounds(12, 58, 580, 268);
            Controls.Add(logBox);

            actionBtn = new Button();
            actionBtn.Text = "Установить";
            actionBtn.SetBounds(480, 338, 112, 34);
            actionBtn.Click += new EventHandler(OnActionClick);
            Controls.Add(actionBtn);
        }

        private void OnActionClick(object sender, EventArgs e)
        {
            if (done) { Close(); return; }
            actionBtn.Enabled = false;
            actionBtn.Text = "Подождите...";
            Thread t = new Thread(Install);
            t.IsBackground = true;
            t.Start();
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            if (autoMode) OnActionClick(null, EventArgs.Empty);
        }

        private void Ui(Action a)
        {
            if (IsDisposed) return;
            try { Invoke(a); } catch { }
        }

        private void Log(string msg)
        {
            try { File.AppendAllText(logFile, msg + Environment.NewLine, new UTF8Encoding(false)); } catch { }
            Ui(delegate { logBox.AppendText(msg + Environment.NewLine); });
        }

        private void Finish(bool ok, string status)
        {
            Log(ok ? "=== OK ===" : "=== FAILED ===");
            Ui(delegate
            {
                statusLbl.Text = status;
                actionBtn.Text = "Закрыть";
                actionBtn.Enabled = true;
                done = true;
            });
            if (autoMode)
            {
                Thread.Sleep(1500);
                Ui(delegate { Close(); });
            }
        }

        private static void KillDiscord()
        {
            Process[] procs = Process.GetProcessesByName("Discord");
            if (procs.Length == 0) return;
            foreach (Process p in procs) { try { p.CloseMainWindow(); } catch { } }
            Thread.Sleep(2000);
            foreach (Process p in Process.GetProcessesByName("Discord")) { try { p.Kill(); } catch { } }
            Thread.Sleep(2000);
        }

        private static Version AppVersion(string dir)
        {
            string name = Path.GetFileName(dir);
            if (name.StartsWith("app-", StringComparison.OrdinalIgnoreCase))
            {
                Version v;
                if (Version.TryParse(name.Substring(4), out v)) return v;
            }
            return new Version(0, 0);
        }

        private static string LatestAppDir(string discordDir)
        {
            string best = null;
            Version bestV = null;
            foreach (string d in Directory.GetDirectories(discordDir, "app-*"))
            {
                Version v = AppVersion(d);
                if (bestV == null || v > bestV) { bestV = v; best = d; }
            }
            return best;
        }

        private static int RunProcess(string exe, string args, string workDir, int timeoutMs, IDictionary<string, string> env, out string output)
        {
            ProcessStartInfo psi = new ProcessStartInfo(exe, args);
            psi.UseShellExecute = false;
            psi.RedirectStandardOutput = true;
            psi.RedirectStandardError = true;
            psi.CreateNoWindow = true;
            if (workDir != null) psi.WorkingDirectory = workDir;
            if (env != null) { foreach (KeyValuePair<string, string> kv in env) psi.EnvironmentVariables[kv.Key] = kv.Value; }
            StringBuilder sb = new StringBuilder();
            using (Process p = new Process())
            {
                p.StartInfo = psi;
                p.OutputDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) { lock (sb) sb.AppendLine(e.Data); } };
                p.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) { lock (sb) sb.AppendLine(e.Data); } };
                p.Start();
                p.BeginOutputReadLine();
                p.BeginErrorReadLine();
                bool exited = p.WaitForExit(timeoutMs);
                if (!exited) { try { p.Kill(); } catch { } }
                try { p.WaitForExit(3000); } catch { }
                int code = 0;
                try { code = p.ExitCode; } catch { }
                lock (sb) { output = sb.ToString(); }
                return code;
            }
        }

        private void Install()
        {
            try
            {
                Log("=== Discord Translate for Vencord setup ===");
                string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                string discordDir = Path.Combine(local, "Discord");
                string discordExe = Path.Combine(discordDir, "Discord.exe");
                if (!File.Exists(discordExe))
                {
                    Log("ОШИБКА: Discord не найден (" + discordExe + "). Сначала установите Discord.");
                    Finish(false, "Discord не найден");
                    return;
                }

                Log("Закрываю Discord...");
                KillDiscord();

                string appDir = LatestAppDir(discordDir);
                if (appDir == null) { Log("ОШИБКА: не найдена папка app-* Discord."); Finish(false, "Ошибка установки"); return; }
                string resources = Path.Combine(appDir, "resources");

                // BetterDiscord conflicts with Vencord: restore vanilla app.asar
                string bdAsar = Path.Combine(resources, "betterdiscord.app.asar");
                if (File.Exists(bdAsar))
                {
                    Log("Найден BetterDiscord - удаляю его инъекцию (конфликтует с Vencord)...");
                    try
                    {
                        string appAsar = Path.Combine(resources, "app.asar");
                        string appFolder = Path.Combine(resources, "app");
                        if (File.Exists(appAsar)) File.Delete(appAsar);
                        if (Directory.Exists(appFolder)) Directory.Delete(appFolder, true);
                        File.Move(bdAsar, appAsar);
                        Log("BetterDiscord отключён.");
                    }
                    catch (Exception ex) { Log("Предупреждение: не удалось убрать BetterDiscord (" + ex.Message + ")"); }
                }

                // extract payload
                string customDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Vencord", "custom");
                Log("Распаковываю Vencord с плагином в " + customDir);
                string zipPath = Path.Combine(Path.GetTempPath(), "vencord_payload_" + Guid.NewGuid().ToString("N") + ".zip");
                using (Stream res = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
                {
                    if (res == null) throw new Exception("ресурс payload.zip не найден");
                    using (FileStream fs = File.Create(zipPath)) res.CopyTo(fs);
                }
                try
                {
                    if (Directory.Exists(customDir)) Directory.Delete(customDir, true);
                    Directory.CreateDirectory(customDir);
                    ZipFile.ExtractToDirectory(zipPath, customDir);
                }
                finally { try { File.Delete(zipPath); } catch { } }
                string cli = Path.Combine(customDir, "VencordInstallerCli.exe");
                if (!File.Exists(cli)) throw new Exception("VencordInstallerCli.exe не найден после распаковки");
                if (!File.Exists(Path.Combine(customDir, "dist", "patcher.js"))) throw new Exception("dist/patcher.js не найден после распаковки");

                // patch Discord
                bool patched = false;
                for (int attempt = 1; attempt <= 3 && !patched; attempt++)
                {
                    Log("Установка Vencord (попытка " + attempt + "/3)...");
                    Dictionary<string, string> env = new Dictionary<string, string>();
                    env["VENCORD_USER_DATA_DIR"] = customDir;
                    env["VENCORD_DEV_INSTALL"] = "1";
                    string outText;
                    int code = RunProcess(cli, "--install --branch stable", customDir, 180000, env, out outText);
                    string[] lines = outText.Split('\n');
                    for (int i = 0; i < lines.Length; i++)
                    {
                        string line = lines[i].Trim();
                        if (line.Length > 0) Log("  " + line);
                    }
                    string appAsar = Path.Combine(resources, "app.asar");
                    if (File.Exists(appAsar))
                    {
                        try
                        {
                            string head = File.ReadAllText(appAsar);
                            if (head.IndexOf("ptr.js", StringComparison.OrdinalIgnoreCase) >= 0 || head.IndexOf("patcher", StringComparison.OrdinalIgnoreCase) >= 0) patched = true;
                        }
                        catch { }
                    }
                    if (!patched) Thread.Sleep(2000);
                }
                if (!patched) throw new Exception("Vencord не установился после 3 попыток (проверьте интернет / антивирус)");
                Log("Vencord установлен.");

                // enable our plugin in Vencord settings
                string vencordData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Vencord");
                string settingsDir = Path.Combine(vencordData, "settings");
                Directory.CreateDirectory(settingsDir);
                string settingsFile = Path.Combine(settingsDir, "settings.json");
                JavaScriptSerializer ser = new JavaScriptSerializer();
                ser.MaxJsonLength = int.MaxValue;
                IDictionary<string, object> root = null;
                if (File.Exists(settingsFile))
                {
                    try { root = ser.DeserializeObject(File.ReadAllText(settingsFile)) as IDictionary<string, object>; } catch { }
                }
                if (root == null) root = new Dictionary<string, object>();
                IDictionary<string, object> plugins = null;
                object pObj;
                if (root.TryGetValue("plugins", out pObj)) plugins = pObj as IDictionary<string, object>;
                if (plugins == null) { plugins = new Dictionary<string, object>(); root["plugins"] = plugins; }
                IDictionary<string, object> dt = null;
                object dtObj;
                if (plugins.TryGetValue("DiscordTranslate", out dtObj)) dt = dtObj as IDictionary<string, object>;
                if (dt == null) { dt = new Dictionary<string, object>(); plugins["DiscordTranslate"] = dt; }
                dt["enabled"] = true;
                File.WriteAllText(settingsFile, ser.Serialize(root), new UTF8Encoding(false));
                Log("Плагин DiscordTranslate включён.");

                string dbg = Environment.GetEnvironmentVariable("DT_DEBUG_PORT");
                Log("Запускаю Discord...");
                if (!string.IsNullOrEmpty(dbg)) Process.Start(discordExe, "--remote-debugging-port=" + dbg);
                else Process.Start(discordExe);

                Finish(true, "Готово! Vencord с переводчиком установлен, Discord запущен.");
            }
            catch (Exception ex)
            {
                Log("ОШИБКА: " + ex.Message);
                Finish(false, "Ошибка: " + ex.Message);
            }
        }
    }

    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            bool auto = false;
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i] == "--auto" || args[i] == "/auto") auto = true;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm(auto));
        }
    }
}
