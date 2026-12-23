using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;

namespace DuskHost {
 internal static class NgrokSetup {
  static string TokenPath {get{return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Neon-Uprising","ngrok-token.dat");}}
  internal static string Token(){try{return Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(TokenPath),null,DataProtectionScope.CurrentUser));}catch{return "";}}
  internal static void Save(string token){
   token=token.Trim();
   if(token.Length<20||token.Length>512||System.Text.RegularExpressions.Regex.IsMatch(token,@"\s"))throw new Exception("Paste the token itself, not the ngrok command.");
   Directory.CreateDirectory(Path.GetDirectoryName(TokenPath));
   File.WriteAllBytes(TokenPath,ProtectedData.Protect(Encoding.UTF8.GetBytes(token),null,DataProtectionScope.CurrentUser));
  }
  internal static string Find(string root){
   string p=Path.Combine(root,"tools","ngrok.exe"); if(File.Exists(p)&&new FileInfo(p).Length>0)return p;
   foreach(string f in (Environment.GetEnvironmentVariable("PATH")??"").Split(';'))try{if(String.IsNullOrWhiteSpace(f))continue;p=Path.Combine(f.Trim('"'),"ngrok.exe");if(File.Exists(p))return Path.GetFullPath(p);}catch{}
   return "";
  }
  static void Open(string url){try{Process.Start(new ProcessStartInfo(url){UseShellExecute=true});}catch{MessageBox.Show("Open "+url+" in your browser.");}}
  sealed class DownloadClient:WebClient {
   protected override WebRequest GetWebRequest(Uri address){WebRequest req=base.GetWebRequest(address);req.Timeout=30000;return req;}
  }
  static void Download(string root){
   string folder=Path.Combine(root,"tools");Directory.CreateDirectory(folder);
   string zip=Path.Combine(folder,"ngrok-"+Guid.NewGuid().ToString("N")+".zip");
   string temp=Path.Combine(folder,"ngrok-"+Guid.NewGuid().ToString("N")+".exe"),dest=Path.Combine(folder,"ngrok.exe");
   try{
    using(DownloadClient wc=new DownloadClient()){wc.DownloadFile("https://bin.ngrok.com/c/bNyj1mQVY4c/ngrok-v3-stable-windows-amd64.zip",zip);}
    using(ZipArchive za=ZipFile.OpenRead(zip)){
     ZipArchiveEntry e=za.GetEntry("ngrok.exe");
     if(e==null||e.Length<1000000||e.Length>150000000)throw new Exception("The official download did not contain a valid ngrok agent.");
     using(Stream input=e.Open())using(FileStream output=File.Create(temp))input.CopyTo(output);
    }
    using(FileStream f=File.OpenRead(temp)){if(f.ReadByte()!=77||f.ReadByte()!=90)throw new Exception("Unexpected ngrok file format.");}
    // Preserve the download's internet origin for Windows security tooling.
    try{File.WriteAllText(temp+":Zone.Identifier","[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=https://bin.ngrok.com/\r\n");}catch{}
    if(!File.Exists(dest))File.Move(temp,dest);
   }finally{try{File.Delete(zip);}catch{}try{File.Delete(temp);}catch{}}
  }
  internal static void Show(IWin32Window owner,string root){
   using(Form f=new Form{Text="Duskline Holdout - ngrok setup",ClientSize=new Size(650,350),StartPosition=FormStartPosition.CenterParent,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,BackColor=Theme.Bg,ForeColor=Theme.Text,Font=Theme.Font(10)}){
    f.Controls.Add(Theme.Label("ONLINE HOST SETUP",23,15,600,40,21,Theme.Cyan,FontStyle.Bold));
    f.Controls.Add(Theme.Label("Install ngrok, then click Get My Auth Token and sign in to your own account. Paste the token below, save, then press Play.",25,65,600,48,11,Theme.Text));
    Label status=Theme.Label("",25,120,600,35,10,Theme.Muted);f.Controls.Add(status);
    Button download=Theme.Button("INSTALL NGROK",25,155,220,40,true), dashboard=Theme.Button("GET MY AUTH TOKEN",260,155,365,40);f.Controls.Add(download);f.Controls.Add(dashboard);
    dashboard.Click+=(s,e)=>Open("https://dashboard.ngrok.com/get-started/your-authtoken");
    f.Controls.Add(Theme.Label("NGROK AUTH TOKEN",25,207,600,20,10,Theme.Muted,FontStyle.Bold));
    TextBox token=new TextBox{Location=new Point(25,234),Size=new Size(600,30),UseSystemPasswordChar=true,Font=Theme.Font(11),MaxLength=512,BackColor=Theme.Dark,ForeColor=Theme.Text,BorderStyle=BorderStyle.FixedSingle};f.Controls.Add(token);
    token.Text=Token();
    Button save=Theme.Button("SAVE SETUP",25,288,300,42,true),close=Theme.Button("CLOSE",341,288,284,42);f.Controls.Add(save);f.Controls.Add(close);
    bool busy=false;
    Action refresh=()=>{bool ok=Find(root).Length>0;status.Text=ok?"Paste only your authtoken (no command or API key).":"ngrok agent not installed yet. Click Install ngrok.";status.ForeColor=ok?Theme.Cyan:Theme.Muted;download.Enabled=!ok&&!busy;save.Enabled=ok&&!busy;};
    refresh();
    download.Click+=(s,e)=>{
     busy=true;download.Enabled=false;save.Enabled=false;close.Enabled=false;status.Text="Downloading official ngrok agent...";status.ForeColor=Theme.Muted;
     BackgroundWorker w=new BackgroundWorker();w.DoWork+=(a,b)=>Download(root);
     w.RunWorkerCompleted+=(a,b)=>{busy=false;close.Enabled=true;if(b.Error!=null){refresh();status.Text="Download failed. Install ngrok from ngrok.com/download, then reopen Setup.";status.ForeColor=Theme.Pink;}else{refresh();}w.Dispose();};
     w.RunWorkerAsync();
    };
    save.Click+=(s,e)=>{try{if(Find(root).Length==0)throw new Exception("Install ngrok first.");Save(token.Text);token.Clear();f.DialogResult=DialogResult.OK;f.Close();}catch(Exception ex){status.Text=ex.Message;status.ForeColor=Theme.Pink;}};
    close.Click+=(s,e)=>f.Close();f.FormClosing+=(s,e)=>{if(busy)e.Cancel=true;token.Clear();};
    f.ShowDialog(owner);
   }
  }
 }
}
