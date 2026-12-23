using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using System.ComponentModel;

namespace DuskHost {
 internal sealed class GuardedSession : IDisposable {
  [StructLayout(LayoutKind.Sequential)] struct BasicLimits {
   public long PerProcessUserTimeLimit, PerJobUserTimeLimit; public uint LimitFlags;
   public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize; public uint ActiveProcessLimit;
   public UIntPtr Affinity; public uint PriorityClass, SchedulingClass;
  }
  [StructLayout(LayoutKind.Sequential)] struct IoCounters { public ulong ReadOperationCount,WriteOperationCount,OtherOperationCount,ReadTransferCount,WriteTransferCount,OtherTransferCount; }
  [StructLayout(LayoutKind.Sequential)] struct ExtendedLimits { public BasicLimits BasicLimitInformation;public IoCounters IoInfo;public UIntPtr ProcessMemoryLimit,JobMemoryLimit,PeakProcessMemoryUsed,PeakJobMemoryUsed; }
  [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct StartupInfo {
   public uint cb;public string lpReserved,lpDesktop,lpTitle;public uint dwX,dwY,dwXSize,dwYSize,dwXCountChars,dwYCountChars,dwFillAttribute,dwFlags;
   public ushort wShowWindow,cbReserved2;public IntPtr lpReserved2,hStdInput,hStdOutput,hStdError;
  }
  [StructLayout(LayoutKind.Sequential)] struct ProcessInfo {public IntPtr hProcess,hThread;public uint dwProcessId,dwThreadId;}
  [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr attrs,string name);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job,int cls,ref ExtendedLimits info,uint length);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
  [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode)] static extern bool CreateProcess(string app,StringBuilder cmd,IntPtr pa,IntPtr ta,bool inherit,uint flags,IntPtr env,string cwd,ref StartupInfo si,out ProcessInfo pi);
  [DllImport("kernel32.dll",SetLastError=true)] static extern uint ResumeThread(IntPtr thread);
  [DllImport("kernel32.dll",SetLastError=true)] static extern uint WaitForSingleObject(IntPtr obj,uint ms);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool GetExitCodeProcess(IntPtr obj,out uint code);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool TerminateProcess(IntPtr obj,uint code);
  [DllImport("kernel32.dll",SetLastError=true)] static extern bool CloseHandle(IntPtr obj);
  static Exception Error(string m){return new Win32Exception(Marshal.GetLastWin32Error(),m);}
  static string Q(string s){return "\""+s.Replace("\"","\\\"")+"\"";}
  IntPtr job=IntPtr.Zero,process=IntPtr.Zero; bool disposed=false;
  public readonly string SessionFolder,StatusFile,InviteFile;
  public uint Pid {get;private set;}
  public GuardedSession(string root,string exe,string testArguments=null,string ngrok=null,string token=null){
   SessionFolder=Path.Combine(Path.GetTempPath(),"dusk-host-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(SessionFolder);
   StatusFile=Path.Combine(SessionFolder,"status.txt");InviteFile=Path.Combine(SessionFolder,"invite.txt");
   ProcessInfo pi=new ProcessInfo();bool assigned=false;string oldStatus=Environment.GetEnvironmentVariable("NEON_STATUS_FILE"),oldInvite=Environment.GetEnvironmentVariable("NEON_INVITE_FILE"),oldNgrok=Environment.GetEnvironmentVariable("NEON_NGROK_EXE"),oldToken=Environment.GetEnvironmentVariable("NGROK_AUTHTOKEN");
   try{
    job=CreateJobObject(IntPtr.Zero,JobName(root));
    int jobError=Marshal.GetLastWin32Error();
    if(job==IntPtr.Zero)throw new Win32Exception(jobError,"Could not create shutdown guard");
    if(jobError==183)throw new Exception("Another Duskline host is open. Use Clear Instances to stop it.");
    ExtendedLimits l=new ExtendedLimits();l.BasicLimitInformation.LimitFlags=0x2000;
    if(!SetInformationJobObject(job,9,ref l,(uint)Marshal.SizeOf(typeof(ExtendedLimits))))throw Error("Could not configure shutdown guard");
    Environment.SetEnvironmentVariable("NEON_STATUS_FILE",StatusFile);Environment.SetEnvironmentVariable("NEON_INVITE_FILE",InviteFile);Environment.SetEnvironmentVariable("NEON_NGROK_EXE",ngrok);Environment.SetEnvironmentVariable("NGROK_AUTHTOKEN",token);
    StartupInfo si=new StartupInfo();si.cb=(uint)Marshal.SizeOf(typeof(StartupInfo));
    string args=testArguments??Q(Path.Combine(root,"host-online.js"));
    if(!CreateProcess(exe,new StringBuilder(Q(exe)+" "+args),IntPtr.Zero,IntPtr.Zero,false,0x08000004,IntPtr.Zero,root,ref si,out pi))throw Error("Could not start the game server");
    process=pi.hProcess;Pid=pi.dwProcessId;
    if(!AssignProcessToJobObject(job,process))throw Error("Could not attach the server to its shutdown guard");
    assigned=true;
    if(ResumeThread(pi.hThread)==0xffffffff)throw Error("Could not start hosting");
   }catch{
    if(!assigned&&pi.hProcess!=IntPtr.Zero)TerminateProcess(pi.hProcess,1);
    Dispose();throw;
   }finally{
    if(pi.hThread!=IntPtr.Zero)CloseHandle(pi.hThread);
    Environment.SetEnvironmentVariable("NEON_STATUS_FILE",oldStatus);Environment.SetEnvironmentVariable("NEON_INVITE_FILE",oldInvite);Environment.SetEnvironmentVariable("NEON_NGROK_EXE",oldNgrok);Environment.SetEnvironmentVariable("NGROK_AUTHTOKEN",oldToken);
   }
  }
  public bool Running {get{return process!=IntPtr.Zero&&WaitForSingleObject(process,0)==258;}}
  public uint ExitCode {get{uint n=1;if(process!=IntPtr.Zero)GetExitCodeProcess(process,out n);return n;}}
  public string Read(string file){try{return File.ReadAllText(file,Encoding.UTF8).Trim();}catch{return "";}}
  [DllImport("kernel32.dll",SetLastError=true,CharSet=CharSet.Unicode)]
  static extern IntPtr OpenJobObject(uint access,bool inherit,string name);
  [DllImport("kernel32.dll",SetLastError=true)]
  static extern bool TerminateJobObject(IntPtr handle,uint exitCode);
  // Scope the Windows job to this installation, account and interactive session.
  static string JobName(string root){
   string key=Path.GetFullPath(root).TrimEnd('\\').ToUpperInvariant();
   using(var sha=System.Security.Cryptography.SHA256.Create())
   using(var user=System.Security.Principal.WindowsIdentity.GetCurrent()){
    return @"Local\DusklineHost-"+user.User.Value+"-"+BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(key)));
   }
  }
  public static bool ClearInstances(string root){
   IntPtr other=OpenJobObject(0x0008,false,JobName(root)); // JOB_OBJECT_TERMINATE
   if(other==IntPtr.Zero){
    int err=Marshal.GetLastWin32Error();
    if(err==2)return false;
    throw new Win32Exception(err,"Could not access the Duskline host.");
   }
   try{
    if(!TerminateJobObject(other,0))throw Error("Could not stop the Duskline host");
    return true;
   }finally{CloseHandle(other);}
  }
  public void Dispose(){
   if(disposed)return;disposed=true;
   if(job!=IntPtr.Zero){CloseHandle(job);job=IntPtr.Zero;}
   if(process!=IntPtr.Zero){WaitForSingleObject(process,2500);CloseHandle(process);process=IntPtr.Zero;}
   foreach(string p in new[]{StatusFile,StatusFile+".tmp",InviteFile,InviteFile+".tmp",Path.Combine(SessionFolder,"ngrok-session.yml")})try{File.Delete(p);}catch{}
   try{Directory.Delete(SessionFolder,false);}catch{}
  }
 }
 internal static class Theme {
  public static Color Bg=Color.FromArgb(16,23,18),Panel=Color.FromArgb(33,42,32),Border=Color.FromArgb(70,83,59),Cyan=Color.FromArgb(214,162,85),Text=Color.FromArgb(235,230,209),Muted=Color.FromArgb(166,178,153),Pink=Color.FromArgb(218,110,87),Dark=Color.FromArgb(20,26,18);
  public static Font Font(float sz,FontStyle style=FontStyle.Regular){return new Font("Segoe UI",sz,style,GraphicsUnit.Point);}
  public static Label Label(string t,int x,int y,int w,int h,float size,Color color,FontStyle style=FontStyle.Regular){return new Label{Text=t,Location=new Point(x,y),Size=new Size(w,h),Font=Font(size,style),ForeColor=color,BackColor=Color.Transparent,AutoSize=false};}
  public static Button Button(string text,int x,int y,int w,int h,bool primary=false){
   Button b=new Button{Text=text,Location=new Point(x,y),Size=new Size(w,h),Font=Font(10,FontStyle.Bold),FlatStyle=FlatStyle.Flat,BackColor=primary?Cyan:Color.FromArgb(45,55,40),ForeColor=primary?Dark:Text,Cursor=Cursors.Hand,UseVisualStyleBackColor=false};
   b.FlatAppearance.BorderSize=1;b.FlatAppearance.BorderColor=primary?Cyan:Border;b.FlatAppearance.MouseOverBackColor=primary?Color.FromArgb(235,187,122):Color.FromArgb(60,72,49);b.FlatAppearance.MouseDownBackColor=Color.FromArgb(84,96,64);return b;
  }
  public static Panel Card(int x,int y,int w,int h){Panel p=new Panel{Location=new Point(x,y),Size=new Size(w,h),BackColor=Panel};p.Paint+=(s,e)=>{using(Pen pen=new Pen(Border))e.Graphics.DrawRectangle(pen,0,0,p.Width-1,p.Height-1);using(SolidBrush br=new SolidBrush(Cyan))e.Graphics.FillRectangle(br,18,0,40,2);};return p;}
 }
 internal sealed class HostWindow : Form {
  readonly string root; GuardedSession session; readonly Timer timer; string url="",lastState="",lastMessage=""; bool opened=false;
  Label state,detail,statusLamp,localStep,tunnelStep,dnsStep,httpsStep,elapsed,inviteHint,footer;
  TextBox invite; Button play,stop,copy,open,log,setup; CheckBox autoOpen; DateTime started;
  public HostWindow(string basePath){
   root=basePath;Text="Duskline Holdout - Host";ClientSize=new Size(790,577);FormBorderStyle=FormBorderStyle.FixedSingle;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;BackColor=Theme.Bg;ForeColor=Theme.Text;Font=Theme.Font(10);AutoScaleMode=AutoScaleMode.Dpi;
   Icon=SystemIcons.Application;
   Panel header=new Panel{Location=new Point(0,0),Size=new Size(790,91),BackColor=Color.FromArgb(23,31,22)};
   header.Paint+=(s,e)=>{using(SolidBrush c=new SolidBrush(Theme.Cyan)){e.Graphics.FillRectangle(c,29,24,5,31);e.Graphics.FillRectangle(c,37,31,4,24);}using(SolidBrush p=new SolidBrush(Theme.Pink))e.Graphics.FillRectangle(p,45,38,4,17);using(Pen p=new Pen(Theme.Border))e.Graphics.DrawLine(p,0,90,790,90);};
   header.Controls.Add(Theme.Label("DUSKLINE HOLDOUT",63,18,510,39,24,Theme.Text,FontStyle.Bold));
   header.Controls.Add(Theme.Label("MULTIPLAYER HOST",65,59,350,19,9,Theme.Cyan,FontStyle.Bold));
   header.Controls.Add(Theme.Label("1-5 SURVIVORS  /  PRIVATE ROOM",552,34,215,25,9,Theme.Muted,FontStyle.Bold));
   Controls.Add(header);
   Panel main=Theme.Card(24,107,742,222);Controls.Add(main);
   main.Controls.Add(Theme.Label("HOSTING STATUS",18,17,370,22,10,Theme.Muted,FontStyle.Bold));
   state=Theme.Label("Ready to host",18,44,700,39,23,Theme.Text,FontStyle.Bold);main.Controls.Add(state);
   statusLamp=Theme.Label("OFFLINE",607,20,115,21,10,Theme.Muted,FontStyle.Bold);statusLamp.TextAlign=ContentAlignment.MiddleRight;main.Controls.Add(statusLamp);
   detail=Theme.Label("Press Play to start your private game server and ngrok tunnel.",20,89,697,43,11,Theme.Muted);main.Controls.Add(detail);
   string[] labels={"SERVER","NGROK","ADDRESS","HTTPS"};
   localStep=Step(main,labels[0],20);tunnelStep=Step(main,labels[1],196);dnsStep=Step(main,labels[2],372);httpsStep=Step(main,labels[3],548);
   elapsed=Theme.Label("",20,191,690,19,9,Theme.Muted);main.Controls.Add(elapsed);
   Panel link=Theme.Card(24,343,742,111);Controls.Add(link);
   link.Controls.Add(Theme.Label("PRIVATE INVITATION",18,13,420,21,10,Theme.Muted,FontStyle.Bold));
   inviteHint=Theme.Label("Available after the connection is verified",439,15,282,19,9,Theme.Muted);inviteHint.TextAlign=ContentAlignment.MiddleRight;link.Controls.Add(inviteHint);
   invite=new TextBox{Location=new Point(19,44),Size=new Size(510,31),Font=Theme.Font(10),ReadOnly=true,Text="No active invite",BorderStyle=BorderStyle.FixedSingle,BackColor=Theme.Dark,ForeColor=Theme.Muted,TabStop=true};link.Controls.Add(invite);
   copy=Theme.Button("COPY INVITE",540,41,185,36);copy.Enabled=false;copy.Click+=(s,e)=>CopyInvite();link.Controls.Add(copy);
   autoOpen=new CheckBox{Text="Open game in browser when ready",ForeColor=Theme.Muted,BackColor=Theme.Panel,Checked=true,Location=new Point(19,79),Size=new Size(460,25),Font=Theme.Font(9)};link.Controls.Add(autoOpen);
   play=Theme.Button("PLAY",24,469,175,45,true);play.Click+=(s,e)=>StartHost();Controls.Add(play);
   stop=Theme.Button("STOP",210,469,115,45);stop.Enabled=false;stop.Click+=(s,e)=>StopHost("Hosting stopped.");Controls.Add(stop);
   open=Theme.Button("OPEN GAME",336,469,155,45);open.Enabled=false;open.Click+=(s,e)=>OpenGame();Controls.Add(open);
   setup=Theme.Button("SETUP",500,469,101,45);setup.Click+=(s,e)=>NgrokSetup.Show(this,root);Controls.Add(setup);
   log=Theme.Button("VIEW LOG",610,469,156,45);log.Click+=(s,e)=>ViewLog();Controls.Add(log);
   Button clear=Theme.Button("CLEAR INSTANCES",559,525,207,39);
   clear.Click+=(s,e)=>ClearInstances();Controls.Add(clear);
   footer=Theme.Label("Closing this window shuts down both the server and the tunnel.",24,536,526,22,9,Theme.Muted);Controls.Add(footer);
   timer=new Timer{Interval=300};timer.Tick+=(s,e)=>TickSession();timer.Start();
   FormClosing+=(s,e)=>{timer.Stop();if(session!=null){session.Dispose();session=null;}};
  }
  Label Step(Panel p,string name,int x){
   Label label=Theme.Label(name,x,146,162,36,10,Theme.Muted,FontStyle.Bold);label.TextAlign=ContentAlignment.MiddleCenter;label.BackColor=Theme.Dark;label.BorderStyle=BorderStyle.FixedSingle;p.Controls.Add(label);return label;
  }
  void StepColor(Label l,bool yes,bool active){l.ForeColor=yes?Theme.Cyan:active?Color.FromArgb(255,211,115):Theme.Muted;l.BackColor=yes?Color.FromArgb(47,64,36):active?Color.FromArgb(55,43,32):Theme.Dark;}
  string FindExe(string exe){
   string p=Path.Combine(root,"tools",exe);if(File.Exists(p))return p;
   foreach(string folder in (Environment.GetEnvironmentVariable("PATH")??"").Split(';'))try{p=Path.Combine(folder.Trim('"'),exe);if(File.Exists(p))return Path.GetFullPath(p);}catch{}
   return "";
  }
  void ClearInstances(){
   if(MessageBox.Show(this,"Stop all hosting sessions for this installation? Players will disconnect and any current run will end.","Clear Duskline instances",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
   try{
    bool own=session!=null;
    if(own)StopHost("Hosting stopped.");
    bool cleared=own||GuardedSession.ClearInstances(root);
    StopHost(cleared?"Duskline instances cleared. Press Play to host again.":"No Duskline host is running. Press Play to start.");
   }catch(Exception ex){StopHost(ex.Message,true);}
  }
  void StartHost(){
   if(session!=null)return;
   try{
    if(!File.Exists(Path.Combine(root,"host-online.js")))throw new Exception("Game files are missing. Keep this launcher in the Zombies folder.");
    string node=FindExe("node.exe"),ngrok=NgrokSetup.Find(root),token=NgrokSetup.Token();
    if(node.Length==0)throw new Exception("Node.js is missing. Install Node.js LTS first.");
    if(ngrok.Length==0||token.Length==0){NgrokSetup.Show(this,root);return;}
    started=DateTime.Now;opened=false;lastState="";lastMessage="";url="";session=new GuardedSession(root,node,null,ngrok,token);
    play.Enabled=false;stop.Enabled=true;setup.Enabled=false;ApplyState("starting","Starting the private game server...");
   }catch(Exception e){StopHost(e.Message,true);}
  }
  void TickSession(){
   if(session==null)return;
   string report=session.Read(session.StatusFile);string[] lines=report.Split(new[]{'\n'},2);
   string st=lines.Length>0?lines[0].Trim():"", msg=lines.Length>1?lines[1].Trim():"";
   if(st.Length>0&&(lastState!=st||lastMessage!=msg)){lastState=st;lastMessage=msg;ApplyState(st,msg);}
   if(st=="ready"){
    string candidate=session.Read(session.InviteFile);
    if(Regex.IsMatch(candidate,@"^https://[a-z0-9-]+\.(?:ngrok-free\.(?:app|dev)|ngrok\.(?:app|dev|io))/#code=[A-F0-9]{16}$",RegexOptions.IgnoreCase)){
     url=candidate;invite.Text=url;invite.ForeColor=Theme.Text;copy.Enabled=true;open.Enabled=true;inviteHint.Text="Verified and ready to share";inviteHint.ForeColor=Theme.Cyan;
     if(!opened){opened=true;if(autoOpen.Checked)OpenGame();}
    }
   }
   if(session!=null&&!session.Running){uint code=session.ExitCode;string why=st=="error"?msg:code==0?"Hosting stopped.":"The server disconnected. Check the hosting log and press Play again.";StopHost(why,code!=0||st=="error");return;}
   if(session!=null){TimeSpan t=DateTime.Now-started;elapsed.Text="SESSION TIME  "+t.ToString(@"mm\:ss")+"    |    The invite appears only after HTTPS verification.";}
  }
  void ApplyState(string st,string message){
   string label="Starting game";Color c=Theme.Muted;int stage=0;
   switch(st){
    case "starting":label="Starting game";stage=1;break;
    case "tunnel":label="Connecting tunnel";stage=2;break;
    case "dns":label="Assigned address";stage=3;break;
    case "https":label="Verifying HTTPS";stage=4;break;

    case "ready":label="Online and ready";stage=5;c=Theme.Cyan;break;
    case "reconnecting":label="Reconnecting tunnel";stage=3;c=Theme.Pink;break;
    case "error":label="Hosting failed";stage=0;c=Theme.Pink;break;
    case "stopped":label="Ready to host";stage=0;break;
   }
   state.Text=label;state.ForeColor=st=="ready"?Theme.Cyan:st=="error"?Theme.Pink:Theme.Text;detail.Text=message;statusLamp.Text=st=="ready"?"ONLINE":st=="stopped"?"OFFLINE":st=="error"?"ERROR":"WORKING";statusLamp.ForeColor=c;
   StepColor(localStep,stage>1,stage==1);StepColor(tunnelStep,stage>2,stage==2);StepColor(dnsStep,stage>3,stage==3);StepColor(httpsStep,stage>4,stage==4);
   if(st!="ready"){url="";invite.Text=st=="reconnecting"?"Waiting for connection to recover":"No active invite";invite.ForeColor=Theme.Muted;copy.Enabled=false;open.Enabled=false;inviteHint.Text="Available after the connection is verified";inviteHint.ForeColor=Theme.Muted;}
  }
  void StopHost(string why,bool failed=false){
   if(session!=null){session.Dispose();session=null;}
   play.Enabled=true;stop.Enabled=false;setup.Enabled=true;elapsed.Text="";ApplyState(failed?"error":"stopped",why);footer.Text="Closing this window shuts down both the server and the tunnel.";
  }
  void CopyInvite(){if(url.Length==0)return;try{Clipboard.SetText(url);footer.Text="Invite copied. Send it to up to four friends.";}catch(Exception){footer.Text="Could not access clipboard. Select and copy the invite manually.";}}
  void OpenGame(){if(url.Length==0)return;try{Process.Start(new ProcessStartInfo(url){UseShellExecute=true});footer.Text="Game opened in browser. Keep this launcher running.";}catch{footer.Text="Use Copy Invite and open the link in your browser.";}}
  void ViewLog(){string p=Path.Combine(root,"latest-host.log");if(!File.Exists(p)){MessageBox.Show("No hosting log yet. Press Play first.","Duskline Holdout",MessageBoxButtons.OK,MessageBoxIcon.Information);return;}try{Process.Start(new ProcessStartInfo("notepad.exe","\""+p+"\""){UseShellExecute=true});}catch{MessageBox.Show(p);}}
 }
 internal static class Program {
  [STAThread] static int Main(string[] args){
   string root=AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
   if(args.Length==2&&args[0]=="--test-guard"){
    try{
     string testRoot=Path.GetTempPath()+Guid.NewGuid().ToString("N"); Directory.CreateDirectory(testRoot); try{
     using(GuardedSession s=new GuardedSession(testRoot,args[1],"-e \"setInterval(()=>{},1000)\"")){
      System.Threading.Thread.Sleep(600);if(!s.Running)return 2;uint pid=s.Pid;
      try{using(var duplicate=new GuardedSession(testRoot,args[1],"-e 0"))return 4;}
      catch(Exception ex){if(!ex.Message.Contains("Another Duskline"))return 5;}
      if(!s.Running||GuardedSession.ClearInstances(testRoot+"-other"))return 6;
      if(!GuardedSession.ClearInstances(testRoot))return 7;
      for(int i=0;i<60&&s.Running;i++)System.Threading.Thread.Sleep(50);
      if(s.Running)return 8;
      s.Dispose();
      if(GuardedSession.ClearInstances(testRoot))return 9;
      using(var restart=new GuardedSession(testRoot,args[1],"-e \"setInterval(()=>{},1000)\"")){
       System.Threading.Thread.Sleep(300);if(!restart.Running)return 10;
      }
      try{using(Process p=Process.GetProcessById((int)pid)){if(!p.WaitForExit(3000))return 3;}}catch(ArgumentException){}
     }
     return 0;}finally{Directory.Delete(testRoot,false);}
    }catch{return 1;}
   }
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);Application.Run(new HostWindow(root));return 0;
  }
 }
}
