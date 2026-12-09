// 課堂通知模組：已通過本機模擬，真實寄信、授權與排程仍需講師課前驗證。
function setupReminderContext() {
  beginRequest_(true);
  try {
    var ctx = requireMember_('admin', {});
    var props = PropertiesService.getScriptProperties();
    props.setProperty('SPREADSHEET_ID', getSpreadsheet_().getId());
    return true;
  } finally { requestRows_ = null; }
}
function reminderItems_() {
  var email = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
  var props = PropertiesService.getScriptProperties();
  var recipient = String(props.getProperty('REMINDER_EMAIL') || '').trim().toLowerCase();
  if (!email || recipient !== email) throw new Error('請設定自己的上課 Email');
  var setting = readAll_('Settings').filter(function(s){return s.key==='householdId';})[0];
  if(!setting) throw new Error('尚未初始化');
  var householdId = JSON.parse(setting.valueJson);
  var member = readAll_('Members').filter(function(m){return m.householdId===householdId && m.status==='active' && m.role==='admin' && String(m.principalRef).toLowerCase()===email;})[0];
  if (!member) throw new Error('僅管理者可設定通知');
  var items = home_({member:member, householdId:householdId},{}).items.filter(function(i){return i.kind==='batch' || i.kind==='lowstock';});
  return {recipient:recipient,items:items,body:items.map(function(i){return i.statusText+'｜'+i.title+(i.dueDate?'｜'+i.dueDate:'');}).join('\n')};
}
function sendDailyReminder() {
  var props = PropertiesService.getScriptProperties();
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  beginRequest_(true);
  try {
    var info=reminderItems_(), today=todayTaipei_();
    if (!info.items.length) return {sent:false,reason:'empty'};
    if (props.getProperty('REMINDER_LAST_SENT')===today) return {sent:false,reason:'duplicate'};
    if (MailApp.getRemainingDailyQuota()<1) return {sent:false,reason:'quota'};
    MailApp.sendEmail(info.recipient,'智慧家庭｜每日提醒',info.body);
    props.setProperty('REMINDER_LAST_SENT',today);
    return {sent:true,count:info.items.length};
  } finally {requestRows_=null;lock.releaseLock();}
}

function previewDailyReminder() {
  beginRequest_(true);
  try {
    var info = reminderItems_();
    console.log(info.items.length ? info.body : '沒有需要提醒的物品');
    return {count:info.items.length, body:info.body};
  } finally { requestRows_=null; }
}
