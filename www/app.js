import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';

const DEFAULTS = { goal: 2500, interval: 90, start: '09:00', end: '23:00', remindersEnabled: true, days: {} };
let state = structuredClone(DEFAULTS);
const $ = (id) => document.getElementById(id);
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const today = () => state.days[todayKey()] || (state.days[todayKey()] = []);
const total = () => today().reduce((n, e) => n + e.amount, 0);
const fmt = n => Math.round(n).toLocaleString('en-IN');
const native = Capacitor.isNativePlatform();

async function load() {
  try {
    const { value } = await Preferences.get({ key: 'hydro-state-v1' });
    if (value) state = { ...DEFAULTS, ...JSON.parse(value), days: JSON.parse(value).days || {} };
  } catch (e) { console.warn('Using fresh local state', e); }
  render();
  if (native) await initializeNotifications();
}
async function save() {
  try { await Preferences.set({ key: 'hydro-state-v1', value: JSON.stringify(state) }); }
  catch { localStorage.setItem('hydro-state-v1', JSON.stringify(state)); }
}
function render() {
  const consumed = total(), pct = Math.min(100, consumed / state.goal * 100), remain = Math.max(0, state.goal-consumed);
  $('consumed').textContent = fmt(consumed); $('goalLabel').textContent = fmt(state.goal);
  $('percent').textContent = `${Math.round(pct)}%`; $('remaining').textContent = remain ? `${fmt(remain)} ml remaining` : 'Daily goal reached 🎉';
  $('progressRing').style.strokeDashoffset = String(571.77 * (1 - pct/100)); $('barFill').style.width = `${pct}%`;
  $('intervalLabel').textContent = `Every ${state.interval} minutes`; $('scheduleLabel').textContent = `${state.start} – ${state.end}`;
  $('reminderStatus').textContent = state.remindersEnabled ? 'ON' : 'PAUSED'; $('reminderStatus').classList.toggle('paused', !state.remindersEnabled);
  $('toggleReminders').textContent = state.remindersEnabled ? 'Pause reminders' : 'Resume reminders';
  const entries = [...today()].reverse();
  $('history').innerHTML = entries.length ? entries.map(e => `<div class="history-item"><span>💧 ${fmt(e.amount)} ml <small>· ${new Date(e.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small></span><strong>Added</strong></div>`).join('') : '<div class="empty">No water logged yet. Start with a glass! 💙</div>';
}
function toast(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2300); }
async function addWater(amount) {
  amount = Math.round(Number(amount)); if (!Number.isFinite(amount) || amount < 1 || amount > 5000) return toast('Enter an amount between 1 and 5,000 ml.');
  today().push({ id: `${Date.now()}-${Math.random()}`, amount, time: new Date().toISOString() }); await save(); render(); toast(`${fmt(amount)} ml added. Keep it up!`);
}
function parseTime(s) { const [h,m]=s.split(':').map(Number); return h*60+m; }
function upcomingTimes(days=5) {
  const [sh,sm]=state.start.split(':').map(Number), [eh,em]=state.end.split(':').map(Number);
  const start=sh*60+sm, end=eh*60+em; if (end<=start) return [];
  const out=[]; const now=new Date();
  for(let day=0;day<days;day++) {
    const base=new Date(now.getFullYear(),now.getMonth(),now.getDate()+day);
    for(let minute=start;minute<=end;minute+=state.interval) {
      const at=new Date(base.getFullYear(),base.getMonth(),base.getDate(),Math.floor(minute/60),minute%60,0,0);
      if(at.getTime()>Date.now()+15000) out.push(at);
    }
  }
  return out;
}
async function initializeNotifications() {
  try {
    const perm=await LocalNotifications.checkPermissions();
    if(perm.display!=='granted') { const req=await LocalNotifications.requestPermissions(); if(req.display!=='granted') { toast('Enable notifications in Android settings to receive reminders.'); return; } }
    await scheduleReminders();
  } catch(e) { console.error(e); toast('Could not set up notifications. Check app permissions.'); }
}
async function scheduleReminders() {
  if(!native) return;
  try {
    await LocalNotifications.cancel({ notifications: (await LocalNotifications.getPending()).notifications.filter(n=>n.id>=1000 && n.id<2000) });
    if(!state.remindersEnabled) return;
    const times=upcomingTimes(30);
    const notifications=times.map((at,i)=>({ id:1000+i, title:'Time for a water break 💧', body:'Take a moment to drink some water. Your daily goal is '+fmt(state.goal)+' ml.', schedule:{ at, allowWhileIdle:true }, extra:{ type:'hydration-reminder' } }));
    if(notifications.length) await LocalNotifications.schedule({ notifications });
  } catch(e) { console.error('Reminder scheduling failed',e); }
}
function showModal(id) { $(id).classList.remove('hidden'); }
function hideModal(id) { $(id).classList.add('hidden'); }

document.querySelectorAll('.quick').forEach(b=>b.addEventListener('click',()=>addWater(b.dataset.amount)));
$('addCustom').addEventListener('click',()=>{addWater($('customAmount').value);$('customAmount').value='';});
$('customAmount').addEventListener('keydown',e=>{if(e.key==='Enter')$('addCustom').click();});
$('settingsOpen').addEventListener('click',()=>{ $('goalInput').value=state.goal; $('intervalInput').value=state.interval; $('startInput').value=state.start; $('endInput').value=state.end; showModal('settingsModal'); });
$('navSettings').addEventListener('click',()=>$('settingsOpen').click()); $('settingsClose').addEventListener('click',()=>hideModal('settingsModal'));
$('saveSettings').addEventListener('click',async()=>{
  const goal=Number($('goalInput').value),start=$('startInput').value,end=$('endInput').value;
  if(!Number.isFinite(goal)||goal<250||goal>10000) return toast('Goal must be between 250 and 10,000 ml.');
  if(!start||!end||parseTime(end)<=parseTime(start)) return toast('Sleep time must be later than wake-up time.');
  state.goal=goal;state.interval=Number($('intervalInput').value);state.start=start;state.end=end;await save();render();await scheduleReminders();hideModal('settingsModal');toast('Your Hydro settings are saved.');
});
$('toggleReminders').addEventListener('click',async()=>{state.remindersEnabled=!state.remindersEnabled;await save();render();if(state.remindersEnabled&&native)await initializeNotifications();else await scheduleReminders();toast(state.remindersEnabled?'Reminders resumed.':'Reminders paused.');});
$('testReminder').addEventListener('click',async()=>{if(!native)return toast('Test notifications are available in the installed Android app.');try{await LocalNotifications.schedule({notifications:[{id:900,title:'Hydro reminder 💧',body:'This is a test notification. Your reminders are ready!',schedule:{at:new Date(Date.now()+1500),allowWhileIdle:true}}]});toast('Test notification scheduled.');}catch(e){toast('Notification permission is required.');}});
$('clearDay').addEventListener('click',async()=>{if(confirm('Clear all water entries for today?')){state.days[todayKey()]=[];await save();render();toast('Today’s entries cleared.');}});
$('navStats').addEventListener('click',()=>{const rows=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;const sum=(state.days[k]||[]).reduce((n,e)=>n+e.amount,0);rows.push(`<div class="stat-box"><small>${d.toLocaleDateString([],{weekday:'short',day:'numeric'})}</small><strong>${fmt(sum)} ml</strong><small>${Math.min(100,Math.round(sum/state.goal*100))}% of goal</small></div>`);} $('weeklyStats').innerHTML=rows.join('');showModal('statsModal');});
$('statsClose').addEventListener('click',()=>hideModal('statsModal'));
$('settingsModal').addEventListener('click',e=>{if(e.target.id==='settingsModal')hideModal('settingsModal');});$('statsModal').addEventListener('click',e=>{if(e.target.id==='statsModal')hideModal('statsModal');});
window.addEventListener('focus',async()=>{if(native&&state.remindersEnabled)await scheduleReminders();});
load();
