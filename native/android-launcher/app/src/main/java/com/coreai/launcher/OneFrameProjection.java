package com.coreai.launcher;

import android.app.Activity;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import java.nio.ByteBuffer;

/** One OS-approved projection. Single frame by default, or opt-in sampled reading. */
final class OneFrameProjection {
    interface Result {
        void frame(Bitmap bitmap);
        void failed();
        void revoked();
    }
    private final Context ctx;
    private final Handler handler;
    private final Result result;
    private MediaProjection projection;
    private MediaProjection.Callback callback;
    private ImageReader reader;
    private VirtualDisplay display;
    private boolean requested,finished,following,scheduled,received;
    OneFrameProjection(Context c,Handler h,Result r){ctx=c;handler=h;result=r;}
    boolean arm(int code,Intent data){
        if(code!=Activity.RESULT_OK||data==null||projection!=null||finished)return false;
        MediaProjectionManager m=ctx.getSystemService(MediaProjectionManager.class);
        if(m==null)return false;
        projection=m.getMediaProjection(code,data);
        if(projection==null)return false;
        callback=new MediaProjection.Callback(){
            @Override public void onStop(){
                if(finished)return;
                finished=true;release(false);result.revoked();
            }
        };
        projection.registerCallback(callback,handler);return true;
    }
    boolean armed(){return projection!=null&&!finished;}
    boolean follow(){following=true;return capture();}
    boolean capture(){
        if(!armed()||requested)return false;
        requested=true;
        try{
            WindowManager wm=ctx.getSystemService(WindowManager.class);
            android.graphics.Rect bounds=wm.getMaximumWindowMetrics().getBounds();
            int sw=bounds.width(),sh=bounds.height();
            if(sw<=0||sh<=0)throw new IllegalStateException("Display unavailable");
            float scale=Math.min(1f,960f/Math.max(sw,sh));
            int w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
            int density=ctx.getResources().getDisplayMetrics().densityDpi;
            reader=ImageReader.newInstance(w,h,PixelFormat.RGBA_8888,2);
            reader.setOnImageAvailableListener(r->{
                if(!following){onImage(r);return;}
                // Coalesce rapid changes. Process the newest image, including
                // the last update of an app that has stopped animating.
                if(finished||scheduled)return;
                scheduled=true;
                handler.postDelayed(()->{scheduled=false;onImage(r);},received?1500:350);
            },handler);
            display=projection.createVirtualDisplay(following?"CORE Live screen reader":"CORE Live one frame",w,h,density,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,reader.getSurface(),null,handler);
            if(display==null)throw new IllegalStateException("Projection display unavailable");
            // Some display drivers do not dispatch the first listener callback reliably. Poll the
            // same one-shot ImageReader; capture still stops after the first obtained frame.
            handler.postDelayed(new Runnable(){public void run(){if(!received&&!finished&&reader!=null){onImage(reader);if(!finished&&!received)handler.postDelayed(this,150);}}},150);
            // Some devices do not invalidate a static source when the display is attached.
            // Ask the SAME display to redraw once, only if the reader is still empty.
            handler.postDelayed(()->{
                if(received||finished||reader==null||display==null)return;
                onImage(reader);
                if(received||finished)return;
                try{
                    display.setSurface(null);
                    display.setSurface(reader.getSurface());
                }catch(RuntimeException e){fail();}
            },1800);
            handler.postDelayed(()->{if(!finished&&!received){android.util.Log.w("COREProjection","Screen timed out");fail();}},10000);
            return true;
        }catch(RuntimeException e){android.util.Log.w("COREProjection","Capture setup refused: "+e.getClass().getSimpleName());fail();return false;}
    }
    private void onImage(ImageReader r){
        if(finished||r!=reader)return;
        Image image=null;Bitmap bitmap=null;
        try{
            image=r.acquireLatestImage();
            if(image==null)return;
            int w=image.getWidth(),h=image.getHeight();
            if(w<=0||h<=0||w>960||h>960)throw new IllegalStateException("Unexpected capture size");
            Image.Plane plane=image.getPlanes()[0];int pixel=plane.getPixelStride(),row=plane.getRowStride();
            ByteBuffer b=plane.getBuffer();
            if(pixel<4||row<w*pixel)throw new IllegalStateException("Unexpected pixel layout");
            int[] colors=new int[w*h];
            for(int y=0;y<h;y++)for(int x=0;x<w;x++){
                int i=y*row+x*pixel;
                if(i+3>=b.limit())throw new IllegalStateException("Incomplete frame");
                int red=b.get(i)&255,green=b.get(i+1)&255,blue=b.get(i+2)&255,alpha=b.get(i+3)&255;
                colors[y*w+x]=(alpha<<24)|(red<<16)|(green<<8)|blue;
            }
            bitmap=Bitmap.createBitmap(colors,w,h,Bitmap.Config.ARGB_8888);
        }catch(RuntimeException e){android.util.Log.w("COREProjection","Frame read failed: "+e.getClass().getSimpleName());if(image!=null){image.close();image=null;}fail();return;}
        finally{if(image!=null)image.close();}
        if(bitmap!=null&&!finished){
            received=true;
            if(!following){finished=true;release(true);}
            result.frame(bitmap);
        }
    }
    private void fail(){if(finished)return;finished=true;release(true);result.failed();}
    void stop(){finished=true;release(true);}
    private void release(boolean stop){
        if(display!=null){try{display.release();}catch(RuntimeException ignored){}display=null;}
        if(reader!=null){try{reader.close();}catch(RuntimeException ignored){}reader=null;}
        if(projection!=null){
            try{if(callback!=null)projection.unregisterCallback(callback);}catch(RuntimeException ignored){}
            if(stop)try{projection.stop();}catch(RuntimeException ignored){}
            projection=null;callback=null;
        }
    }
}
