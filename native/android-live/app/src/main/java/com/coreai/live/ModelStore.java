package com.coreai.live;

import android.content.Context;
import android.net.Uri;
import android.os.StatFs;
import java.io.*;
import java.security.MessageDigest;
import java.util.Locale;

final class ModelStore {
    static final String MODEL="model.gguf", VISION="mmproj.gguf";
    static final String MODEL_SHA="217002fa8008ef4fc6d548353a3aebef055a96e6ff8e0e2c0953ef8254a89c14";
    static final String VISION_SHA="5a5ba634d46f9888599963bfc52194eadf099e1efdbee46d71957d911cf62654";
    static File dir(Context c){return new File(c.getFilesDir(),"qwen");}
    static File binary(Context c){return new File(c.getApplicationInfo().nativeLibraryDir,"libcore_qwen_exec.so");}
    static boolean hasFiles(Context c){return binary(c).isFile()&&new File(dir(c),MODEL).isFile()&&new File(dir(c),VISION).isFile();}
    private static String hash(InputStream in,OutputStream out,long maximum) throws Exception {
        MessageDigest digest=MessageDigest.getInstance("SHA-256"); byte[] buf=new byte[1024*1024]; long n=0;
        for(int count;(count=in.read(buf))!=-1;){if(Thread.currentThread().isInterrupted())throw new InterruptedIOException();n+=count;if(n>maximum)throw new IOException("File too large");digest.update(buf,0,count);if(out!=null)out.write(buf,0,count);}
        StringBuilder hex=new StringBuilder(64); for(byte b:digest.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255)); return hex.toString();
    }
    static boolean verify(Context c) throws Exception {
        if(!hasFiles(c))return false;
        for(String name:new String[]{MODEL,VISION}){File file=new File(dir(c),name);if(!file.getCanonicalFile().getParentFile().equals(dir(c).getCanonicalFile())||!file.isFile())return false;
            try(InputStream in=new BufferedInputStream(new FileInputStream(file))){if(!hash(in,null,limit(name)).equals(expected(name)))return false;}}
        return true;
    }
    private static long limit(String name){return MODEL.equals(name)?3_500_000_000L:450_000_000L;}
    private static String expected(String name){return MODEL.equals(name)?MODEL_SHA:VISION_SHA;}
    static synchronized void importUri(Context c,Uri source,boolean vision) throws Exception {
        if(source==null||!"content".equals(source.getScheme()))throw new IOException("Choose a local document");
        String name=vision?VISION:MODEL;File folder=dir(c);if(!folder.exists()&&!folder.mkdirs())throw new IOException("Cannot create local storage");
        if(new StatFs(folder.getAbsolutePath()).getAvailableBytes()<limit(name))throw new IOException("Insufficient free internal storage");
        File temporary=File.createTempFile("import-", ".part",folder);
        try(InputStream raw=c.getContentResolver().openInputStream(source); OutputStream out=new BufferedOutputStream(new FileOutputStream(temporary))){
            if(raw==null||!hash(new BufferedInputStream(raw),out,limit(name)).equals(expected(name)))throw new IOException("SHA-256 mismatch; model not imported");
            out.flush();
        }catch(Exception e){temporary.delete();throw e;}
        File dest=new File(folder,name);
        if(!temporary.renameTo(dest)){temporary.delete();throw new IOException("Unable to save verified local file");}
    }
}
