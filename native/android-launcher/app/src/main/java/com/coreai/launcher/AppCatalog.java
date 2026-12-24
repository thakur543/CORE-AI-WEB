package com.coreai.launcher;

import android.content.*;
import android.content.pm.*;
import android.os.Build;
import java.security.MessageDigest;
import java.util.*;

final class AppCatalog {
    static final class Candidate {
        final String label, packageName, className, fingerprint;
        Candidate(String label,String pkg,String cls,String identity){this.label=label;packageName=pkg;className=cls;fingerprint=identity;}
        ComponentName component(){return new ComponentName(packageName,className);}
        boolean same(Candidate other){
            return other!=null&&label.equals(other.label)&&packageName.equals(other.packageName)&&className.equals(other.className)&&fingerprint.equals(other.fingerprint);
        }
        String display(){return label+" ("+packageName+")\n"+className;}
    }
    private final Context c;private final PackageManager pm;
    AppCatalog(Context c){this.c=c;pm=c.getPackageManager();}
    static Intent launcherIntent(){return new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);}
    private String identity(String pkg) throws Exception {
        int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        PackageInfo info=pm.getPackageInfo(pkg,flags);
        Signature[] sigs=Build.VERSION.SDK_INT>=28&&info.signingInfo!=null?info.signingInfo.getApkContentsSigners():info.signatures;
        if(sigs==null||sigs.length==0)throw new IllegalStateException("No package signer");
        List<String> hashes=new ArrayList<>();
        for(Signature s:sigs){MessageDigest digest=MessageDigest.getInstance("SHA-256");StringBuilder h=new StringBuilder();for(byte b:digest.digest(s.toByteArray()))h.append(String.format(Locale.ROOT,"%02x",b&255));hashes.add(h.toString());}
        Collections.sort(hashes);
        long version=Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
        return version+":"+info.lastUpdateTime+":"+hashes;
    }
    private static boolean blocked(int state){
        return state==PackageManager.COMPONENT_ENABLED_STATE_DISABLED||state==PackageManager.COMPONENT_ENABLED_STATE_DISABLED_USER||state==PackageManager.COMPONENT_ENABLED_STATE_DISABLED_UNTIL_USED;
    }
    private boolean currentlyEnabled(String pkg,ComponentName component){
        try{return !blocked(pm.getApplicationEnabledSetting(pkg))&&!blocked(pm.getComponentEnabledSetting(component));}
        catch(IllegalArgumentException unavailable){return false;}
    }
    List<Candidate> matches(String normalizedLabel){
        List<Candidate> found=new ArrayList<>();Set<ComponentName> seen=new HashSet<>();
        for(ResolveInfo r:pm.queryIntentActivities(launcherIntent(),0)){
            ActivityInfo ai=r.activityInfo;
            if(ai==null||!ai.exported||!ai.enabled||ai.applicationInfo==null||!ai.applicationInfo.enabled||ai.packageName.equals(c.getPackageName()))continue;
            CharSequence loaded=r.loadLabel(pm);String label=loaded==null?"":loaded.toString();
            ComponentName component=new ComponentName(ai.packageName,ai.name);
            if(!CommandParser.normalized(label).equals(normalizedLabel)||!seen.add(component)||!currentlyEnabled(ai.packageName,component))continue;
            try{found.add(new Candidate(label,ai.packageName,ai.name,identity(ai.packageName)));}catch(Exception ignored){}
        }
        found.sort(Comparator.comparing((Candidate x)->x.packageName).thenComparing(x->x.className));return found;
    }
    Intent revalidate(Candidate chosen){
        if(chosen==null||!currentlyEnabled(chosen.packageName,chosen.component()))return null;
        List<Candidate> current=matches(CommandParser.normalized(chosen.label));
        boolean exact=false;for(Candidate x:current)if(chosen.same(x)){exact=true;break;}
        if(!exact)return null;
        Intent explicit=launcherIntent().setComponent(chosen.component());
        ResolveInfo resolved=pm.resolveActivity(explicit,0);
        if(resolved==null||resolved.activityInfo==null)return null;
        ActivityInfo ai=resolved.activityInfo;
        if(!ai.exported||!ai.enabled||ai.applicationInfo==null||!ai.applicationInfo.enabled||
           !chosen.packageName.equals(ai.packageName)||!chosen.className.equals(ai.name))return null;
        try{if(!currentlyEnabled(chosen.packageName,chosen.component())||!chosen.fingerprint.equals(identity(chosen.packageName)))return null;}catch(Exception e){return null;}
        return explicit;
    }
}
