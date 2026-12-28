package com.coreai.launcher;

import android.content.Context;
import android.graphics.Bitmap;
import android.os.Handler;
import com.googlecode.tesseract.android.TessBaseAPI;
import java.io.*;
import java.util.concurrent.*;
import java.util.function.Consumer;

/** One local worker and one pending frame. Never write screen pixels or OCR results to disk. */
final class LiveReading {
    private final Context context;
    private final Handler main;
    private final Consumer<String> result;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private TessBaseAPI ocr;
    private Bitmap current,next;
    private boolean closed,busy;
    private volatile boolean cancelled;
    LiveReading(Context c,Handler handler,Consumer<String> result){
        context=c.getApplicationContext();main=handler;this.result=result;
    }
    boolean updating(){return busy;}
    void submit(Bitmap bitmap){
        if(closed){bitmap.recycle();return;}
        if(current!=null&&current.sameAs(bitmap)){
            if(next!=null){next.recycle();next=null;}
            bitmap.recycle();return;
        }
        if(busy){if(next!=null)next.recycle();next=bitmap;return;}
        if(current!=null)current.recycle();
        current=bitmap;busy=true;
        worker.execute(()->{
            String text=null;
            try{
                if(!cancelled){
                    if(ocr==null)initialize();
                    ocr.setImage(bitmap);
                    String candidate=ocr.getUTF8Text();
                    text=candidate!=null&&ocr.meanConfidence()>=55?candidate:"";
                    ocr.clear();
                }
            }catch(IOException|RuntimeException|LinkageError failed){
                // No OCR output or app contents in diagnostics.
                android.util.Log.w("COREProjection","Reader failure "+failed.getClass().getSimpleName()
                    +" at "+(failed.getStackTrace().length>0?failed.getStackTrace()[0].toString():"unknown"));
                text=null;
            }
            final String value=text;
            main.post(()->{
                if(closed)return;
                busy=false;
                if(value==null){result.accept(null);return;}
                if(next!=null){
                    Bitmap latest=next;next=null;
                    submit(latest);return;
                }
                result.accept(value);
            });
        });
    }
    private void initialize() throws IOException {
        File root=new File(context.getNoBackupFilesDir(),"reader-1");
        File data=new File(root,"tessdata");if(!data.isDirectory()&&!data.mkdirs())throw new IOException();
        File english=new File(data,"eng.traineddata");
        if(!english.isFile()){
            File tmp=File.createTempFile("ocr",".tmp",data);
            try{
                try(InputStream in=context.getAssets().open("eng.traineddata");
                    OutputStream out=new FileOutputStream(tmp)){
                    byte[] buf=new byte[16384];
                    for(int n;(n=in.read(buf))!=-1;)out.write(buf,0,n);
                }
                if(!tmp.renameTo(english)&&!english.isFile())throw new IOException();
            }finally{tmp.delete();}
        }
        ocr=new TessBaseAPI();
        if(!ocr.init(root.getAbsolutePath()+File.separator,"eng",TessBaseAPI.OEM_LSTM_ONLY))throw new IOException("Reader init");
        ocr.setPageSegMode(11); // sparse text, suitable for labels and menus
    }
    void close(){
        if(closed)return;
        closed=true;cancelled=true;
        if(next!=null){next.recycle();next=null;}
        Bitmap last=current;current=null;
        worker.execute(()->{
            if(ocr!=null){ocr.recycle();ocr=null;}
            if(last!=null)last.recycle();
        });
        worker.shutdown();
    }
}
