import 'react-native-url-polyfill/auto';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://ixamlnbwiloljjausfhi.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_6IET7vw0BPfNjMm0bZdyyA_AtekS37m';
const API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://food-uae-six.vercel.app').replace(/\/$/, '');
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } });
const KEYS = { profile: 'foodai_profile', meals: 'foodai_meals', plan: 'foodai_mobile_plan', language: 'foodai_mobile_language' };
const copy = {
  en: { brand:'FoodAI', tagline:'Eat smarter. Feel better.', today:'Today', calories:'Calories', protein:'Protein', goal:'Daily goal', scan:'Scan a meal', barcode:'Barcode lookup', meals:'Meal history', profile:'My goals', home:'Home', add:'Add meal', noMeals:'No meals yet. Scan your first meal to get started.', email:'Email address', password:'Password', signIn:'Sign in', signUp:'Create account', signOut:'Sign out', welcome:'Welcome back', scanHint:'Take a photo of your meal and FoodAI will estimate its nutrition.', choosePhoto:'Choose meal photo', analyzing:'Analysing your meal…', name:'Food name', kcal:'Calories (kcal)', proteinG:'Protein (g)', save:'Save meal', cancel:'Cancel', target:'Daily calorie target', proteinTarget:'Daily protein target (g)', saveGoals:'Save goals', barcodeHint:'Enter a product barcode', lookup:'Look up product', language:'العربية', authHint:'Sign in to sync your meals across devices.', error:'Something went wrong', todayMeals:'Today’s meals', total:'Total today', success:'Meal saved', emptyBarcode:'Enter a barcode first.' },
  ar: { brand:'فود AI', tagline:'غذاء أذكى. حياة أفضل.', today:'اليوم', calories:'السعرات', protein:'البروتين', goal:'الهدف اليومي', scan:'تصوير وجبة', barcode:'بحث بالباركود', meals:'سجل الوجبات', profile:'أهدافي', home:'الرئيسية', add:'إضافة وجبة', noMeals:'لا توجد وجبات بعد. ابدأ بتصوير وجبتك الأولى.', email:'البريد الإلكتروني', password:'كلمة المرور', signIn:'تسجيل الدخول', signUp:'إنشاء حساب', signOut:'تسجيل الخروج', welcome:'مرحباً بعودتك', scanHint:'التقط صورة لوجبتك وسيقدّر FoodAI قيمتها الغذائية.', choosePhoto:'اختر صورة الوجبة', analyzing:'جارٍ تحليل الوجبة…', name:'اسم الطعام', kcal:'السعرات الحرارية', proteinG:'البروتين (غ)', save:'حفظ الوجبة', cancel:'إلغاء', target:'هدف السعرات اليومي', proteinTarget:'هدف البروتين اليومي (غ)', saveGoals:'حفظ الأهداف', barcodeHint:'أدخل رقم الباركود', lookup:'البحث عن المنتج', language:'English', authHint:'سجّل الدخول لمزامنة وجباتك بين الأجهزة.', error:'حدث خطأ', todayMeals:'وجبات اليوم', total:'الإجمالي اليوم', success:'تم حفظ الوجبة', emptyBarcode:'أدخل رقم الباركود أولاً.' }
};
const n = v => Math.max(0, Number(v) || 0);
const todayKey = () => new Date().toISOString().slice(0,10);

export default function App() {
  const [session,setSession] = useState(null);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [tab,setTab] = useState('home');
  const [lang,setLang] = useState('en');
  const [profile,setProfile] = useState({ calories:2000, protein:100, name:'' });
  const [meals,setMeals] = useState([]);
  const [barcode,setBarcode] = useState('');
  const [draft,setDraft] = useState(null);
  const t = copy[lang];
  const rtl = lang === 'ar';

  useEffect(() => {
    let mounted = true;
    (async()=>{
      try {
        const [storedLang,p,m] = await Promise.all([AsyncStorage.getItem(KEYS.language),AsyncStorage.getItem(KEYS.profile),AsyncStorage.getItem(KEYS.meals)]);
        if(storedLang) setLang(storedLang);
        if(p) setProfile(JSON.parse(p));
        if(m) setMeals(JSON.parse(m));
        const {data:{session:current}} = await supabase.auth.getSession();
        if(mounted) setSession(current);
        if(current) await loadCloud(current.user.id);
      } catch(e) { console.warn(e); }
      finally { if(mounted) setLoading(false); }
    })();
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,current)=>{setSession(current);});
    return ()=>{mounted=false;subscription.unsubscribe();};
  },[]);

  const persist = async (nextProfile=profile,nextMeals=meals) => {
    await Promise.all([AsyncStorage.setItem(KEYS.profile,JSON.stringify(nextProfile)),AsyncStorage.setItem(KEYS.meals,JSON.stringify(nextMeals))]);
    if(session?.user?.id) {
      const {data:existing,error:readError} = await supabase.from('foodai_user_data').select('data').eq('user_id',session.user.id).maybeSingle();
      if(readError) { console.warn('FoodAI cloud read:',readError.message); return; }
      const snapshot = { ...(existing?.data || {}), foodai_profile: nextProfile, foodai_meals: nextMeals };
      const {error} = await supabase.from('foodai_user_data').upsert({user_id:session.user.id,data:snapshot,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error) console.warn('FoodAI cloud sync:',error.message);
    }
  };
  const loadCloud = async userId => {
    const {data,error} = await supabase.from('foodai_user_data').select('data').eq('user_id',userId).maybeSingle();
    if(error) { console.warn('Cloud sync unavailable:',error.message); return; }
    if(data?.data) {
      const cloudProfile=data.data.foodai_profile;
      const cloudMeals=data.data.foodai_meals;
      if(cloudProfile) {setProfile(cloudProfile);await AsyncStorage.setItem(KEYS.profile,JSON.stringify(cloudProfile));}
      if(cloudMeals) {setMeals(cloudMeals);await AsyncStorage.setItem(KEYS.meals,JSON.stringify(cloudMeals));}
    }
  };
  const signIn = async (email,password,create) => {
    setBusy(true);
    const result = create ? await supabase.auth.signUp({email,password}) : await supabase.auth.signInWithPassword({email,password});
    setBusy(false);
    if(result.error) Alert.alert(t.error,result.error.message);
    else if(result.data.user?.id && result.data.session) await loadCloud(result.data.user.id);
    else if(create && !result.data.session) Alert.alert(t.brand,'Check your email to confirm your account.');
  };
  const signOut = async()=>{await supabase.auth.signOut();setSession(null);};
  const changeLang = async()=>{const next=lang==='en'?'ar':'en';setLang(next);await AsyncStorage.setItem(KEYS.language,next);};
  const todayMeals = useMemo(()=>meals.filter(m=>(m.date||'').slice(0,10)===todayKey()),[meals]);
  const totals = useMemo(()=>todayMeals.reduce((a,m)=>({calories:a.calories+n(m.calories),protein:a.protein+n(m.protein)}),{calories:0,protein:0}),[todayMeals]);

  const choosePhoto = async () => {
    const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!permission.granted){Alert.alert(t.error,'Please allow photo library access.');return;}
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.75,base64:true});
    if(result.canceled) return;
    const asset=result.assets[0];
    setBusy(true);
    try {
      const response=await fetch(API_BASE+'/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'food',image:'data:'+asset.mimeType+';base64,'+asset.base64,language:lang})});
      const body=await response.json();
      if(!response.ok) throw new Error(body.error||'Food analysis failed');
      const food=body.data||body.food||body.result||body;
      setDraft({name:food.foodName||food.name||food.food_name||'Meal',calories:n(food.calories??food.caloriesKcal??food.kcal),protein:n(food.protein??food.proteinG),image:asset.uri,details:food});
      setTab('scan');
    } catch(e) { Alert.alert(t.error,e.message); }
    finally {setBusy(false);}
  };
  const lookupBarcode = async()=>{
    if(!barcode.trim()){Alert.alert(t.error,t.emptyBarcode);return;}
    setBusy(true);
    try {
      const response=await fetch('https://world.openfoodfacts.org/api/v2/product/'+encodeURIComponent(barcode.trim())+'.json');
      const data=await response.json();
      if(data.status!==1||!data.product) throw new Error('Product not found');
      const p=data.product,nu=p.nutriments||{};
      setDraft({name:p.product_name||p.generic_name||'Packaged food',calories:n(nu['energy-kcal_100g']??nu['energy-kcal']),protein:n(nu.proteins_100g),details:{brand:p.brands,serving:p.serving_size}});
      setTab('scan');
    } catch(e){Alert.alert(t.error,e.message);}
    finally{setBusy(false);}
  };
  const saveDraft = async()=>{
    if(!draft) return;
    const item={id:Date.now().toString(),name:draft.name,calories:n(draft.calories),protein:n(draft.protein),date:new Date().toISOString(),details:draft.details||{}};
    const next=[item,...meals];setMeals(next);await persist(profile,next);setDraft(null);setTab('meals');Alert.alert(t.brand,t.success);
  };
  const saveProfile = async()=>{
    const next={...profile,calories:n(profile.calories)||2000,protein:n(profile.protein)||100};
    setProfile(next);await persist(next,meals);Alert.alert(t.brand,t.success);
  };

  if(loading) return <Screen><ActivityIndicator size="large" color="#1f7657"/></Screen>;
  if(!session) return <AuthScreen t={t} rtl={rtl} busy={busy} onSubmit={signIn} onLang={changeLang}/>;

  return <SafeAreaView style={styles.safe}>
    <ExpoStatusBar style="dark"/>
    <View style={styles.header}>
      <View><Text style={styles.brand}>{t.brand}<Text style={styles.brandMark}>.</Text></Text><Text style={styles.tagline}>{t.tagline}</Text></View>
      <TouchableOpacity onPress={changeLang} style={styles.lang}><Text style={styles.langText}>{t.language}</Text></TouchableOpacity>
    </View>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {tab==='home' && <View>
        <Text style={[styles.eyebrow,rtl&&styles.rtl]}>{t.today}</Text><Text style={[styles.heading,rtl&&styles.rtl]}>{t.welcome}</Text>
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>{t.total}</Text><Text style={styles.heroNumber}>{Math.round(totals.calories).toLocaleString()} <Text style={styles.heroUnit}>kcal</Text></Text>
          <View style={styles.progressTrack}><View style={[styles.progressFill,{width:Math.min(100,totals.calories/(n(profile.calories)||2000)*100)+'%'}]}/></View>
          <Text style={styles.heroFoot}>{Math.round(totals.calories)} / {n(profile.calories)||2000} kcal</Text>
        </View>
        <View style={styles.statsRow}>
          <Stat title={t.protein} value={Math.round(totals.protein)+' g'} foot={'/ '+(n(profile.protein)||100)+' g'} />
          <Stat title={t.goal} value={todayMeals.length.toString()} foot={t.todayMeals}/>
        </View>
        <Text style={[styles.sectionTitle,rtl&&styles.rtl]}>{t.todayMeals}</Text>
        {todayMeals.length===0?<Text style={styles.muted}>{t.noMeals}</Text>:todayMeals.slice(0,4).map(m=><MealRow key={m.id} item={m}/>)}
        <TouchableOpacity style={styles.primary} onPress={choosePhoto}><Text style={styles.primaryText}>＋  {t.scan}</Text></TouchableOpacity>
      </View>}
      {tab==='scan' && <View>
        <Text style={[styles.heading,rtl&&styles.rtl]}>{t.scan}</Text>
        <Text style={styles.muted}>{t.scanHint}</Text>
        {draft ? <View style={styles.card}>
          {draft.image?<Image source={{uri:draft.image}} style={styles.foodImage}/>:null}
          <Field label={t.name} value={draft.name} onChange={v=>setDraft({...draft,name:v})}/>
          <Field label={t.kcal} value={String(draft.calories)} onChange={v=>setDraft({...draft,calories:v})} keyboardType="numeric"/>
          <Field label={t.proteinG} value={String(draft.protein)} onChange={v=>setDraft({...draft,protein:v})} keyboardType="numeric"/>
          <TouchableOpacity style={styles.primary} onPress={saveDraft}><Text style={styles.primaryText}>{t.save}</Text></TouchableOpacity>
          <TouchableOpacity style={styles.secondary} onPress={()=>setDraft(null)}><Text style={styles.secondaryText}>{t.cancel}</Text></TouchableOpacity>
        </View>:<><TouchableOpacity style={styles.scanTile} onPress={choosePhoto}><Text style={styles.scanEmoji}>📸</Text><Text style={styles.scanTitle}>{t.choosePhoto}</Text><Text style={styles.muted}>AI food recognition · Nutrition estimate</Text></TouchableOpacity>
          <Text style={styles.sectionTitle}>{t.barcode}</Text><Field label={t.barcodeHint} value={barcode} onChange={setBarcode} keyboardType="number-pad"/>
          <TouchableOpacity style={styles.secondary} onPress={lookupBarcode}><Text style={styles.secondaryText}>{t.lookup}</Text></TouchableOpacity></>}
      </View>}
      {tab==='meals' && <View><Text style={[styles.heading,rtl&&styles.rtl]}>{t.meals}</Text>{meals.length===0?<Text style={styles.muted}>{t.noMeals}</Text>:meals.map(m=><MealRow key={m.id} item={m}/>)}</View>}
      {tab==='profile' && <View><Text style={[styles.heading,rtl&&styles.rtl]}>{t.profile}</Text><View style={styles.card}><Field label={t.target} value={String(profile.calories)} onChange={v=>setProfile({...profile,calories:v})} keyboardType="numeric"/><Field label={t.proteinTarget} value={String(profile.protein)} onChange={v=>setProfile({...profile,protein:v})} keyboardType="numeric"/><TouchableOpacity style={styles.primary} onPress={saveProfile}><Text style={styles.primaryText}>{t.saveGoals}</Text></TouchableOpacity></View><TouchableOpacity style={styles.secondary} onPress={signOut}><Text style={styles.secondaryText}>{t.signOut}</Text></TouchableOpacity></View>}
    </ScrollView>
    <View style={styles.tabBar}>
      <Tab icon="⌂" label={t.home} active={tab==='home'} onPress={()=>setTab('home')}/>
      <Tab icon="◎" label={t.scan} active={tab==='scan'} onPress={()=>{setDraft(null);setTab('scan')}}/>
      <Tab icon="☷" label={t.meals} active={tab==='meals'} onPress={()=>setTab('meals')}/>
      <Tab icon="◉" label={t.profile} active={tab==='profile'} onPress={()=>setTab('profile')}/>
    </View>
    {busy&&<View style={styles.busy}><ActivityIndicator color="#fff"/><Text style={styles.busyText}>{t.analyzing}</Text></View>}
  </SafeAreaView>;
}

function Screen({children}){return <SafeAreaView style={styles.safe}><ExpoStatusBar style="dark"/>{children}</SafeAreaView>}
function AuthScreen({t,rtl,busy,onSubmit,onLang}){
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[create,setCreate]=useState(false);
  return <Screen><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={styles.authWrap}>
    <View style={styles.authLogo}><Text style={styles.logoEmoji}>🥑</Text><Text style={styles.brand}>{t.brand}<Text style={styles.brandMark}>.</Text></Text><Text style={styles.tagline}>{t.tagline}</Text></View>
    <View style={styles.card}><Text style={[styles.heading,rtl&&styles.rtl]}>{create?t.signUp:t.signIn}</Text><Text style={styles.muted}>{t.authHint}</Text>
      <Field label={t.email} value={email} onChange={setEmail} keyboardType="email-address" autoCapitalize="none"/>
      <Field label={t.password} value={password} onChange={setPassword} secureTextEntry/>
      <TouchableOpacity style={styles.primary} disabled={busy} onPress={()=>onSubmit(email.trim(),password,create)}><Text style={styles.primaryText}>{busy?'…':create?t.signUp:t.signIn}</Text></TouchableOpacity>
      <TouchableOpacity style={styles.textButton} onPress={()=>setCreate(!create)}><Text style={styles.link}>{create?t.signIn:t.signUp}</Text></TouchableOpacity>
    </View><TouchableOpacity onPress={onLang} style={styles.textButton}><Text style={styles.link}>{t.language}</Text></TouchableOpacity>
  </KeyboardAvoidingView></Screen>
}
function Field({label,value,onChange,keyboardType,secureTextEntry,autoCapitalize}){return <View style={styles.fieldWrap}><Text style={styles.fieldLabel}>{label}</Text><TextInput value={String(value??'')} onChangeText={onChange} keyboardType={keyboardType||'default'} secureTextEntry={secureTextEntry} autoCapitalize={autoCapitalize||'sentences'} placeholderTextColor="#9ba69f" style={styles.input}/></View>}
function Stat({title,value,foot}){return <View style={styles.statCard}><Text style={styles.statTitle}>{title}</Text><Text style={styles.statValue}>{value}</Text><Text style={styles.statFoot}>{foot}</Text></View>}
function MealRow({item}){return <View style={styles.mealRow}><View style={styles.mealIcon}><Text>🥗</Text></View><View style={{flex:1}}><Text style={styles.mealName}>{item.name}</Text><Text style={styles.mealSub}>{new Date(item.date).toLocaleDateString()}</Text></View><View><Text style={styles.mealKcal}>{Math.round(n(item.calories))} kcal</Text><Text style={styles.mealSub}>{Math.round(n(item.protein))} g protein</Text></View></View>}
function Tab({icon,label,active,onPress}){return <TouchableOpacity style={styles.tab} onPress={onPress}><Text style={[styles.tabIcon,active&&styles.tabActive]}>{icon}</Text><Text style={[styles.tabLabel,active&&styles.tabActive]}>{label}</Text></TouchableOpacity>}
const styles=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#f7f8f3'},header:{paddingHorizontal:22,paddingTop:12,paddingBottom:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#f7f8f3'},brand:{fontSize:25,fontWeight:'900',letterSpacing:-1,color:'#183d30'},brandMark:{color:'#78a85b'},tagline:{fontSize:11,color:'#75847b',marginTop:2},lang:{paddingHorizontal:13,paddingVertical:9,borderRadius:18,backgroundColor:'#e9efe6'},langText:{fontWeight:'700',color:'#285b43'},content:{paddingHorizontal:20,paddingTop:12,paddingBottom:36},eyebrow:{fontSize:12,color:'#72917e',fontWeight:'800',textTransform:'uppercase',letterSpacing:1.5},heading:{fontSize:28,fontWeight:'900',color:'#1b3d30',marginTop:6,marginBottom:16,letterSpacing:-.8},rtl:{textAlign:'right'},heroCard:{backgroundColor:'#1d503d',borderRadius:24,padding:22,marginTop:12},heroLabel:{color:'#d1e5d8',fontWeight:'600',fontSize:13},heroNumber:{color:'#fff',fontSize:39,fontWeight:'900',marginTop:9},heroUnit:{fontSize:15,fontWeight:'600',color:'#d1e5d8'},progressTrack:{height:8,backgroundColor:'#527866',borderRadius:8,marginTop:20,overflow:'hidden'},progressFill:{height:8,backgroundColor:'#b6d88a',borderRadius:8},heroFoot:{color:'#d1e5d8',fontSize:12,marginTop:8},statsRow:{flexDirection:'row',gap:12,marginTop:13},statCard:{flex:1,backgroundColor:'#fff',borderRadius:18,padding:17,borderWidth:1,borderColor:'#edf0e9'},statTitle:{color:'#75847b',fontSize:12,fontWeight:'700'},statValue:{fontSize:25,fontWeight:'900',color:'#1c4837',marginTop:8},statFoot:{fontSize:11,color:'#8b978f',marginTop:3},sectionTitle:{fontSize:17,fontWeight:'800',color:'#254536',marginTop:25,marginBottom:12},muted:{fontSize:13,lineHeight:20,color:'#7d8981',marginBottom:12},primary:{backgroundColor:'#286b4d',borderRadius:15,paddingVertical:16,alignItems:'center',marginTop:17},primaryText:{color:'#fff',fontSize:15,fontWeight:'800'},secondary:{backgroundColor:'#eaf0e9',borderRadius:15,paddingVertical:15,alignItems:'center',marginTop:10},secondaryText:{color:'#286044',fontWeight:'800',fontSize:14},card:{backgroundColor:'#fff',borderRadius:22,padding:18,borderWidth:1,borderColor:'#edf0e9',marginTop:12},fieldWrap:{marginTop:14},fieldLabel:{fontSize:12,color:'#64746a',fontWeight:'700',marginBottom:7},input:{backgroundColor:'#f7f9f5',borderWidth:1,borderColor:'#e7ece5',borderRadius:12,paddingHorizontal:14,paddingVertical:13,color:'#1e3e30',fontSize:15},scanTile:{backgroundColor:'#edf3e9',borderRadius:22,padding:28,alignItems:'center',marginTop:18,borderWidth:1,borderColor:'#dfe9d9'},scanEmoji:{fontSize:36,marginBottom:12},scanTitle:{fontSize:18,fontWeight:'800',color:'#28583f',marginBottom:6},foodImage:{width:'100%',height:170,borderRadius:15,marginBottom:8},mealRow:{backgroundColor:'#fff',borderRadius:15,padding:13,marginBottom:9,flexDirection:'row',alignItems:'center',gap:11,borderWidth:1,borderColor:'#edf0e9'},mealIcon:{width:40,height:40,borderRadius:13,backgroundColor:'#edf4e9',alignItems:'center',justifyContent:'center'},mealName:{fontWeight:'800',fontSize:14,color:'#294636'},mealSub:{fontSize:11,color:'#87928b',marginTop:4},mealKcal:{fontWeight:'800',fontSize:13,color:'#315c43',textAlign:'right'},tabBar:{flexDirection:'row',backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#e9eee8',paddingTop:10,paddingBottom:Platform.OS==='ios'?22:12},tab:{flex:1,alignItems:'center',gap:3},tabIcon:{fontSize:20,color:'#8d9a91'},tabLabel:{fontSize:10,color:'#8d9a91',fontWeight:'600'},tabActive:{color:'#286b4d',fontWeight:'900'},busy:{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'rgba(15,43,31,.76)',alignItems:'center',justifyContent:'center',gap:12},busyText:{color:'#fff',fontWeight:'700'},authWrap:{flex:1,justifyContent:'center',padding:24},authLogo:{alignItems:'center',marginBottom:28},logoEmoji:{fontSize:42,marginBottom:8},textButton:{alignItems:'center',padding:14},link:{color:'#286b4d',fontWeight:'800'},});
