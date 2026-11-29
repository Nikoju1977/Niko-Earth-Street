package com.studioniko.rf;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.net.wifi.WifiInfo;
import android.widget.*;
import android.text.InputType;
import org.json.*;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
 private final JSONArray samples=new JSONArray();
 private EditText x,y,z;
 private TextView status;
 private CheckBox consent;
 private Button export;
 private static final int EXPORT=41;
 private EditText field(LinearLayout layout,String label,String initial){TextView t=new TextView(this);t.setText(label);layout.addView(t);EditText v=new EditText(this);v.setSingleLine(true);v.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL|InputType.TYPE_NUMBER_FLAG_SIGNED);v.setText(initial);layout.addView(v);return v;}
 @Override public void onCreate(Bundle b){super.onCreate(b);ScrollView sc=new ScrollView(this);LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);l.setPadding(24,40,24,28);sc.addView(l);setContentView(sc);
 TextView title=new TextView(this);title.setText("NIKO RF Collector");title.setTextSize(25);l.addView(title);
 Button rtt=new Button(this);rtt.setText("Recalage Wi-Fi RTT + IMU");l.addView(rtt);rtt.setOnClickListener(v->startActivity(new Intent(this,RttActivity.class)));
 TextView info=new TextView(this);info.setText("Mesure ponctuelle du Wi-Fi actuellement connecté. Utiliser uniquement un réseau autorisé, rester sur le même réseau et saisir les coordonnées locales mesurées. Aucun scan des réseaux, identifiant, Internet ou suivi de personnes.");l.addView(info);
 consent=new CheckBox(this);consent.setText("Je dispose de l’autorisation du réseau et du lieu");l.addView(consent);
 x=field(l,"X (m)","0");y=field(l,"Y (m)","1.2");z=field(l,"Z (m)","0");
 status=new TextView(this);l.addView(status);
 Button capture=new Button(this);capture.setText("Mesurer le Wi-Fi connecté");l.addView(capture);capture.setOnClickListener(v->capture());
 export=new Button(this);export.setText("Exporter JSON pour NIKO");export.setEnabled(false);l.addView(export);export.setOnClickListener(v->{Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.setType("application/json");i.addCategory(Intent.CATEGORY_OPENABLE);i.putExtra(Intent.EXTRA_TITLE,"niko-rf.json");try{startActivityForResult(i,EXPORT);}catch(Exception e){status.setText("Sélecteur de fichier indisponible");}});
 Button erase=new Button(this);erase.setText("Effacer les mesures");l.addView(erase);erase.setOnClickListener(v->clear());
 consent.setOnCheckedChangeListener((v,checked)->{if(!checked)clear();});
 }
 private void clear(){while(samples.length()>0)samples.remove(samples.length()-1);export.setEnabled(false);status.setText("Mesures effacées");}
 private double num(EditText v){return Double.parseDouble(v.getText().toString().trim().replace(',','.'));}
 private void capture(){if(!consent.isChecked()){status.setText("Autorisation requise");return;}if(samples.length()>=1000){status.setText("Limite de 1 000 mesures");return;}try{
 double a=num(x),b=num(y),c=num(z);if(!Double.isFinite(a)||!Double.isFinite(b)||!Double.isFinite(c)||Math.abs(a)>15||Math.abs(c)>15||b<0||b>6)throw new IllegalArgumentException("Coordonnées invalides");
 ConnectivityManager cm=(ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);NetworkCapabilities nc=cm.getNetworkCapabilities(cm.getActiveNetwork());if(nc==null||!nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI))throw new IllegalStateException("Connectez-vous au Wi-Fi autorisé");
 WifiManager wm=(WifiManager)getApplicationContext().getSystemService(WIFI_SERVICE);WifiInfo wi=wm.getConnectionInfo();int dbm=wi.getRssi();if(dbm<-100||dbm>-10)throw new IllegalStateException("Mesure RSSI indisponible");
 JSONObject p=new JSONObject();p.put("x",a);p.put("y",b);p.put("z",c);p.put("rssi",dbm);samples.put(p);export.setEnabled(true);status.setText(dbm+" dBm · "+samples.length()+" mesures locales");
 }catch(Exception e){status.setText("Mesure impossible : "+e.getMessage());}}
 @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request!=EXPORT||result!=RESULT_OK||data==null||data.getData()==null||!consent.isChecked()||samples.length()==0)return;try(OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new IllegalStateException("Fichier indisponible");JSONObject j=new JSONObject();j.put("source","niko-rf-rssi-v1");j.put("unit","m");j.put("samples",samples);out.write(j.toString().getBytes(StandardCharsets.UTF_8));status.setText("JSON exporté");}catch(Exception e){status.setText("Export impossible");}}
}
