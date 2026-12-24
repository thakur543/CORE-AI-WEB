using System;
using System.Drawing;
using System.Windows.Forms;
class CoreDiscoveryFixture {
    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        var f=new Form { Text="CORE Discovery Test Fixture", Width=560, Height=340, StartPosition=FormStartPosition.CenterScreen };
        var c=new ComboBox { Name="colorChoice", AccessibleName="Color options", Left=35,Top=35,Width=200,DropDownStyle=ComboBoxStyle.DropDownList };
        c.Items.AddRange(new object[]{"Red","Blue","Green"});c.SelectedIndex=0;
        var l=new ComboBox { Name="layoutChoice", AccessibleName="Layout choice", Left=35,Top=100,Width=200,DropDownStyle=ComboBoxStyle.DropDownList };
        l.Items.AddRange(new object[]{"One","Two","Three"});l.SelectedIndex=0;
        var b=new Button { Text="Send message", AccessibleName="Send message", Left=35,Top=165,Width=160 };
        var p=new TextBox { AccessibleName="Password", UseSystemPasswordChar=true,Left=35,Top=220,Width=200,Text="synthetic-test-only" };
        f.Controls.AddRange(new Control[]{c,l,b,p});Application.Run(f);
    }
}
