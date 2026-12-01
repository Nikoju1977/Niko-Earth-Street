package com.studioniko.rf;

import android.Manifest;
import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.os.SystemClock;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.wifi.WifiManager;
import android.net.wifi.ScanResult;
import android.net.wifi.rtt.*;
import android.widget.*;
import org.json.*;
import java.util.*;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class RttActivity extends Activity implements SensorEventListener {
 private EditText config; private CheckBox consent,local3d; private TextView status; private Button export;
 private SensorManager sensors; private float[] rotation; private long rotationTime; private int generation;
 private JSONObject snapshot; private boolean resumed;
 private static final int EXPORT=83,PERMISSIONS=84;
 @Override public void onCreate(Bundle b){super.onCreate(b);
  ScrollView sc=new ScrollView(this);LinearLayout l=new LinearLayout(this);l.setOrientation(1);l.setPadding(24,40,24,24);sc.addView(l);setContentView(sc);
  TextView h=new TextView(this);h.setText("NIKO · Wi-Fi RTT + IMU");h.setTextSize(24);l.addView(h);
  TextView info=new TextView(this);info.setText("Mesure de distance réelle, Android 9+ et bornes FTM compatibles. Saisissez uniquement vos bornes autorisées : alias, BSSID, latitude, longitude, incertitude en mètres et différence de hauteur borne-téléphone (dh). Restez immobile. Aucun identifiant exporté, aucun Internet.");l.addView(info);
  consent=new CheckBox(this);consent.setText("Je suis autorisé à mesurer ces bornes et ce lieu");l.addView(consent);
  local3d=new CheckBox(this);local3d.setText("Mode local 3D : 4 à 8 bornes, x/y/z connus en mètres, hauteurs différentes (Y vertical)");l.addView(local3d);
  config=new EditText(this);config.setMinLines(5);config.setHint("[{\"alias\":\"A\",\"bssid\":\"...\",\"lat\":0,\"lon\":0,\"accuracy\":1,\"dh\":1.5}, ...]");l.addView(config);local3d.setOnCheckedChangeListener((v,checked)->{generation++;snapshot=null;export.setEnabled(false);config.setText("");config.setHint(checked?"[{\"alias\":\"A\",\"bssid\":\"...\",\"x\":0,\"y\":2.5,\"z\":0,\"accuracy\":0.3}, ...]":"[{\"alias\":\"A\",\"bssid\":\"...\",\"lat\":0,\"lon\":0,\"accuracy\":1,\"dh\":1.5}, ...]");});
  Button measure=new Button(this);measure.setText("Mesurer les bornes RTT autorisées");l.addView(measure);measure.setOnClickListener(v->measure());
  status=new TextView(this);l.addView(status);
  export=new Button(this);export.setText("Exporter mesures RTT / IMU");export.setEnabled(false);l.addView(export);export.setOnClickListener(v->{if(snapshot==null||!consent.isChecked())return;Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.setType("application/json");i.addCategory(Intent.CATEGORY_OPENABLE);i.putExtra(Intent.EXTRA_TITLE,"niko-rtt.json");startActivityForResult(i,EXPORT);});
  consent.setOnCheckedChangeListener((v,checked)->{if(!checked){generation++;snapshot=null;rotation=null;export.setEnabled(false);config.setText("");sensors.unregisterListener(this);status.setText("Mesures effacées");}else startSensor();});
  sensors=(SensorManager)getSystemService(SENSOR_SERVICE);
 }
 private void startSensor(){if(!resumed||!consent.isChecked())return;Sensor s=sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);if(s!=null)sensors.registerListener(this,s,SensorManager.SENSOR_DELAY_UI);}
 @Override protected void onResume(){super.onResume();resumed=true;startSensor();}
 @Override protected void onPause(){resumed=false;generation++;sensors.unregisterListener(this);rotation=null;super.onPause();}
 @Override public void onSensorChanged(SensorEvent e){if(consent.isChecked()&&e.sensor.getType()==Sensor.TYPE_ROTATION_VECTOR){rotation=new float[4];SensorManager.getQuaternionFromVector(rotation,e.values);rotationTime=SystemClock.elapsedRealtime();}}
 @Override public void onAccuracyChanged(Sensor s,int a){}
 private boolean has(String p){return checkSelfPermission(p)==PackageManager.PERMISSION_GRANTED;}
 private void measure(){if(!consent.isChecked()||!resumed)return;
  if(Build.VERSION.SDK_INT<28||!getPackageManager().hasSystemFeature(PackageManager.FEATURE_WIFI_RTT)){status.setText("Wi-Fi RTT non pris en charge par cet appareil");return;}
  ArrayList<String> missing=new ArrayList<>();if(!has(Manifest.permission.ACCESS_FINE_LOCATION)){missing.add(Manifest.permission.ACCESS_FINE_LOCATION);missing.add(Manifest.permission.ACCESS_COARSE_LOCATION);}if(Build.VERSION.SDK_INT>=33&&!has(Manifest.permission.NEARBY_WIFI_DEVICES))missing.add(Manifest.permission.NEARBY_WIFI_DEVICES);
  if(!missing.isEmpty()){requestPermissions(missing.toArray(new String[0]),PERMISSIONS);status.setText("Accordez les autorisations puis relancez la mesure.");return;}
  if(Build.VERSION.SDK_INT>=28)range();
 }
 @android.annotation.TargetApi(28)
 private void range(){final int id=++generation;snapshot=null;export.setEnabled(false);
  try{
   WifiRttManager mgr=(WifiRttManager)getSystemService(WIFI_RTT_RANGING_SERVICE);
   if(mgr==null||!mgr.isAvailable())throw new IllegalStateException("RTT indisponible : activez Wi-Fi et localisation");
   final boolean local=local3d.isChecked();final int minimum=local?4:3;
   JSONArray input=new JSONArray(config.getText().toString());if(input.length()<minimum||input.length()>8)throw new IllegalArgumentException("3 à 8 bornes connues requises");
   Map<String,JSONObject> allowed=new HashMap<>();Set<String> aliases=new HashSet<>();
   for(int i=0;i<input.length();i++){JSONObject a=input.getJSONObject(i);String mac=a.getString("bssid").toLowerCase(Locale.ROOT),alias=a.getString("alias");double lat=a.getDouble(local?"x":"lat"),lon=a.getDouble(local?"z":"lon"),acc=a.getDouble("accuracy"),dh=a.getDouble(local?"y":"dh");if(!mac.matches("([0-9a-f]{2}:){5}[0-9a-f]{2}")||!alias.matches("[-_a-zA-Z0-9]{1,32}")||!aliases.add(alias)||allowed.containsKey(mac)||!Double.isFinite(lat)||!Double.isFinite(lon)||!Double.isFinite(acc)||!Double.isFinite(dh)||(local?(Math.abs(lat)>15||Math.abs(lon)>15||acc<0.1||acc>5||dh<0||dh>6):(Math.abs(lat)>85||Math.abs(lon)>180||acc<0.2||acc>10||Math.abs(dh)>10)))throw new IllegalArgumentException("Borne invalide");allowed.put(mac,a);}
   WifiManager wm=(WifiManager)getApplicationContext().getSystemService(WIFI_SERVICE);RangingRequest.Builder builder=new RangingRequest.Builder();Set<String> chosen=new HashSet<>();
   for(ScanResult s:wm.getScanResults()){String mac=s.BSSID==null?"":s.BSSID.toLowerCase(Locale.ROOT);long age=SystemClock.elapsedRealtime()-s.timestamp/1000;if(allowed.containsKey(mac)&&s.is80211mcResponder()&&age>=0&&age<=60000&&chosen.add(mac))builder.addAccessPoint(s);}
   if(chosen.size()<minimum)throw new IllegalStateException("Moins de 3 bornes FTM autorisées récentes. Actualisez le Wi-Fi via les réglages Android.");
   status.setText("Mesure en cours · "+chosen.size()+" bornes");
   mgr.startRanging(builder.build(),getMainExecutor(),new RangingResultCallback(){
    @Override public void onRangingFailure(int code){if(id==generation)status.setText("RTT indisponible ("+code+")");}
    @Override public void onRangingResults(List<RangingResult> results){if(id!=generation||!resumed||!consent.isChecked())return;
     try{JSONArray readings=new JSONArray();for(RangingResult r:results){if(r.getStatus()!=RangingResult.STATUS_SUCCESS||r.getMacAddress()==null)continue;JSONObject a=allowed.get(r.getMacAddress().toString().toLowerCase(Locale.ROOT));if(a==null)continue;double d=r.getDistanceMm()/1000.0,sd=r.getDistanceStdDevMm()/1000.0;if(d<=0||d>100||sd<0||sd>10||r.getNumSuccessfulMeasurements()<2)continue;
       JSONObject item=new JSONObject();for(String k:local?new String[]{"alias","x","y","z","accuracy"}:new String[]{"alias","lat","lon","accuracy","dh"})item.put(k,a.get(k));item.put("distance",d);item.put("sigma",Math.max(.5,sd));readings.put(item);}
       if(readings.length()<minimum)throw new IllegalStateException("Moins de 3 distances valides");
       JSONObject j=new JSONObject();j.put("version",local?"niko-rtt-local-3d-v1":"niko-rtt-v1");j.put("time",System.currentTimeMillis());j.put("ranges",readings);
       if(rotation!=null&&SystemClock.elapsedRealtime()-rotationTime<1000){JSONArray q=new JSONArray();for(float f:rotation)q.put(f);j.put("imuQuaternionWxyz",q);}
       snapshot=j;export.setEnabled(true);status.setText(readings.length()+" distances RTT valides · export local disponible");
     }catch(Exception e){status.setText(e.getMessage());}
    }
   });
  }catch(Exception e){status.setText("Mesure impossible : "+e.getMessage());}
 }
 @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request!=EXPORT||result!=RESULT_OK||data==null||data.getData()==null||!consent.isChecked()||snapshot==null)return;try(OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new IllegalStateException();out.write(snapshot.toString().getBytes(StandardCharsets.UTF_8));status.setText("Mesures exportées");}catch(Exception e){status.setText("Export impossible");}}
}
