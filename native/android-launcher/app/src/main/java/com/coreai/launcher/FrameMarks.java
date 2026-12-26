package com.coreai.launcher;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.MotionEvent;
import android.widget.ImageView;
import java.util.ArrayList;

/** Temporary drawing on the app's own still preview. Never edit or persist the source bitmap. */
final class FrameMarks extends ImageView {
    private final Paint ink=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final ArrayList<Path> strokes=new ArrayList<>();
    private Path draft;
    private int points;
    private float startX,startY;
    FrameMarks(Context context){
        super(context);
        setSaveEnabled(false);
        ink.setStyle(Paint.Style.STROKE);
        ink.setStrokeCap(Paint.Cap.ROUND);
        ink.setStrokeJoin(Paint.Join.ROUND);
    }
    void undo(){if(!strokes.isEmpty())strokes.remove(strokes.size()-1);invalidate();}
    void clear(){strokes.clear();draft=null;invalidate();}
    int count(){return strokes.size();}
    @Override protected void onSizeChanged(int w,int h,int oldW,int oldH){
        super.onSizeChanged(w,h,oldW,oldH);clear();
    }
    private void paintMark(Canvas c,Path p){
        float density=getResources().getDisplayMetrics().density;
        ink.setColor(0xbb0a1830);ink.setStrokeWidth(5*density);c.drawPath(p,ink);
        ink.setColor(0xff64f9da);ink.setStrokeWidth(3*density);c.drawPath(p,ink);
    }
    @Override protected void onDraw(Canvas canvas){
        super.onDraw(canvas);
        for(Path path:strokes)paintMark(canvas,path);
        if(draft!=null)paintMark(canvas,draft);
    }
    @Override public boolean performClick(){super.performClick();return true;}
    @Override public boolean onTouchEvent(MotionEvent e){
        if(e.getActionMasked()==MotionEvent.ACTION_DOWN){
            if(getDrawable()==null||strokes.size()>=40)return false;
            if(getParent()!=null)getParent().requestDisallowInterceptTouchEvent(true);
            points=0;startX=e.getX();startY=e.getY();draft=new Path();draft.moveTo(startX,startY);
            return true;
        }
        if(draft==null)return false;
        switch(e.getActionMasked()){
            case MotionEvent.ACTION_MOVE:
                if(points<900&&Math.hypot(e.getX()-startX,e.getY()-startY)>4){
                    draft.lineTo(e.getX(),e.getY());points++;
                }
                break;
            case MotionEvent.ACTION_UP:
                if(points==0){draft.addCircle(startX,startY,16*getResources().getDisplayMetrics().density,Path.Direction.CW);performClick();}
                strokes.add(draft);draft=null;break;
            case MotionEvent.ACTION_CANCEL:
            case MotionEvent.ACTION_POINTER_DOWN:
                draft=null;break;
            default:break;
        }
        if(draft==null&&getParent()!=null)getParent().requestDisallowInterceptTouchEvent(false);
        invalidate();return true;
    }
}
