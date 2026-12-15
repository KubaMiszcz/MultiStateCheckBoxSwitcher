const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
class Plugin {
  constructor() { this.commands = {}; }
  async loadData() { return this.saved; }
  registerDomEvent(_doc, _name, handler) { this.click = handler; }
  addSettingTab(tab) { this.tab = tab; }
  async saveData(data) { this.saved = JSON.parse(JSON.stringify(data)); }
  addCommand(command) { this.commands[command.id] = command.editorCallback; }
}
class PluginSettingTab {}
async function plugin(saved) {
  const module = { exports: {} };
  const elements = [];
  let observer;
  class MutationObserver { constructor(callback) { this.callback=callback; observer=this; } observe() {this.active=true;} disconnect(){this.active=false;} }
  const doc = {body:{},querySelectorAll:()=>elements};
  vm.runInNewContext(fs.readFileSync('main.js', 'utf8'), {
    module, exports: module.exports, document: doc, MutationObserver,
    require: name => { if (name === 'obsidian') return { Plugin, PluginSettingTab, MarkdownView: class {} }; throw Error(name); }
  });
  const instance = new module.exports.default();
  instance.saved = saved;
  instance.elements = elements;
  instance.mutate = () => { if(observer?.active) observer.callback(); };
  await instance.onload();
  return instance;
}
class Editor {
  constructor(lines, anchor = {line:0,ch:0}, head = anchor) {
    this.lines = [...lines]; this.anchor = {...anchor}; this.head = {...head};
  }
  getCursor(which) {
    const a = this.anchor, h = this.head;
    const forward = a.line < h.line || (a.line === h.line && a.ch <= h.ch);
    return {...(which === 'anchor' ? a : which === 'from' ? (forward ? a : h) : which === 'to' ? (forward ? h : a) : h)};
  }
  getLine(n) { return this.lines[n]; }
  setLine(n, value) { this.lines[n] = value; }
  setCursor(pos) { this.setSelection(pos, pos); }
  setSelection(a, h = a) { this.anchor = {...a}; this.head = {...h}; }
  somethingSelected() { return this.anchor.line !== this.head.line || this.anchor.ch !== this.head.ch; }
}
test('primary states cycle in original order', async () => {
  const p = await plugin(); const e = new Editor(['- [ ] task']);
  for (const state of ['/', 'x', ' ']) {
    p.commands['toggle-three-state'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});
test('additional states skip disabled entries and wrap to unchecked', async () => {
  const p = await plugin({AdditionalStates:[{value:'!',isEnabled:true},{value:'?',isEnabled:false},{value:'i',isEnabled:true}]});
  const e = new Editor(['- [ ] task']);
  for (const state of ['!', 'i', ' ']) {
    p.commands['toggle-additional-states'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});
test('primary command handles multiline selection', async () => {
  const p = await plugin(); const e = new Editor(['- [ ] first','- [/] second'],{line:0,ch:0},{line:1,ch:12});
  p.commands['toggle-three-state'](e);
  assert.deepEqual(e.lines,['- [/] first','- [x] second']);
});
test('additional command leaves plain text unchanged', async () => {
  const p = await plugin(); const e = new Editor(['plain text']);
  p.commands['toggle-additional-states'](e);
  assert.equal(e.lines[0],'plain text');
});

test('issue #10: insertion places cursor after checkbox', async () => {
  const p = await plugin(); const e = new Editor(['']);
  p.commands['toggle-three-state'](e);
  assert.equal(e.lines[0], '- [ ] ');
  assert.deepEqual(e.getCursor(), {line:0,ch:6});
});
test('issue #10: insertion preserves cursor offset in text', async () => {
  const p = await plugin(); const e = new Editor(['task'],{line:0,ch:2});
  p.commands['toggle-three-state'](e);
  assert.equal(e.lines[0], '- [ ] task');
  assert.deepEqual(e.getCursor(), {line:0,ch:8});
});
test('issue #11: nested checkboxes cycle without losing indentation', async () => {
  const p = await plugin();
  for (const indent of ['    ', '\t', '  \t']) {
    const e = new Editor(['- [ ] parent',indent+'- [ ] child'],{line:1,ch:0});
    for (const state of ['/', 'x', ' ']) {
      p.commands['toggle-three-state'](e);
      assert.equal(e.lines[1],indent+'- ['+state+'] child');
      assert.equal(e.lines[0],'- [ ] parent');
    }
  }
});
test('issue #11: checkbox insertion preserves indentation', async () => {
  const p = await plugin(); const e = new Editor(['\tchild'],{line:0,ch:1});
  p.commands['toggle-three-state'](e);
  assert.equal(e.lines[0],'\t- [ ] child');
  assert.deepEqual(e.getCursor(),{line:0,ch:7});
});
test('issue #11: bare nested checkbox is recognized', async () => {
  const p = await plugin(); const e = new Editor(['    - [ ]']);
  p.commands['toggle-three-state'](e);
  assert.equal(e.lines[0],'    - [/]');
});
test('issue #11: additional states preserve indentation', async () => {
  const p = await plugin(); const e = new Editor(['\t- [ ] child']);
  p.commands['toggle-additional-states'](e);
  assert.equal(e.lines[0],'\t- [!] child');
});

test('issue #8: primary command returns from any custom state', async () => {
  const p = await plugin();
  for (const state of ['?', '!', 'z']) {
    const e = new Editor(['\t- ['+state+'] task']);
    p.commands['toggle-three-state'](e);
    assert.equal(e.lines[0], '\t- [ ] task');
  }
});
test('issue #8: all states cycle in order without duplicates or disabled entries', async () => {
  const p = await plugin({AdditionalStates:[
    {value:'!',isEnabled:true},{value:'x',isEnabled:true},
    {value:'?',isEnabled:false},{value:'!',isEnabled:true},
    {value:'i',isEnabled:true},{value:' ',isEnabled:true}
  ]});
  const e = new Editor(['- [ ] task']);
  for (const state of ['/', 'x', '!', 'i', ' ']) {
    p.commands['toggle-all-states'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});
test('issue #8: overlapping custom settings do not block primary cycle', async () => {
  const p = await plugin({AdditionalStates:[{value:' ',isEnabled:true},{value:'/',isEnabled:true}]});
  const e = new Editor(['- [ ] task']);
  for (const state of ['/', 'x', ' ']) {
    p.commands['toggle-three-state'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});
test('issue #8: all states handles plain text and empty custom list', async () => {
  const p = await plugin({AdditionalStates:[]});
  const e = new Editor(['task']);
  for (const state of [' ', '/', 'x', ' ']) {
    p.commands['toggle-all-states'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});
test('issue #9: more than twelve custom states survive load and save', async () => {
  const states = [...'abcdefghijklmnop'].map(value=>({value,isEnabled:true}));
  const p = await plugin({AdditionalStates:states});
  await p.saveSettings();
  assert.equal(p.saved.AdditionalStates.length,16);
  const e = new Editor(['- [ ] task']);
  for (const state of [...'abcdefghijklmnop',' ']) {
    p.commands['toggle-additional-states'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});
test('issue #9: add and remove states without changing existing entries', async () => {
  const p = await plugin({AdditionalStates:[{value:'!',isEnabled:true}]});
  for(let i=0;i<15;i++) await p.tab.addState();
  assert.equal(p.settings.AdditionalStates.length,16);
  assert.equal(p.settings.AdditionalStates[15].isEnabled,false);
  await p.tab.removeState(1);
  assert.equal(p.saved.AdditionalStates.length,15);
  assert.equal(p.saved.AdditionalStates[0].value,'!');
});
test('additional cycling ignores duplicate states and retains configured primary entries', async () => {
  const p = await plugin({AdditionalStates:[
    {value:'!',isEnabled:false},{value:'!',isEnabled:true},
    {value:'!',isEnabled:true},{value:'x',isEnabled:true},{value:'',isEnabled:false}
  ]});
  const e = new Editor(['- [ ] task']);
  for (const state of ['!', 'x', ' ']) {
    p.commands['toggle-additional-states'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});

test('reverse cycles wrap, skip disabled and duplicate states', async () => {
  const p = await plugin({AdditionalStates:[{value:'!',isEnabled:true},{value:'?',isEnabled:false},{value:'!',isEnabled:true},{value:'i',isEnabled:true}]});
  const e = new Editor(['- [ ] task']);
  for (const state of ['i','!',' ']) {
    p.commands['toggle-additional-states-reverse'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
  for (const state of ['i','!','x','/',' ']) {
    p.commands['toggle-all-states-reverse'](e);
    assert.equal(e.lines[0], '- ['+state+'] task');
  }
});
test('click setting defaults to native and is persisted', async () => {
  const p = await plugin();
  assert.equal(p.settings.ClickCycle,'native');
  p.settings.ClickCycle='additional';
  await p.saveSettings();
  assert.equal(p.saved.ClickCycle,'additional');
});
test('click cycles only mapped checkbox and leaves unrelated events untouched', async () => {
  const p = await plugin({ClickCycle:'all',AdditionalStates:[{value:'!',isEnabled:true}]});
  const lines=['- [ ] other','  - [x] clicked'];
  const target={matches:s=>s==='input.task-list-item-checkbox'};
  const editor={cm:{dom:{contains:t=>t===target},posAtDOM:()=>10},offsetToPos:()=>({line:1,ch:2}),getLine:n=>lines[n],replaceRange:(value,from,to)=>{lines[from.line]=lines[from.line].slice(0,from.ch)+value+lines[to.line].slice(to.ch);}};
  p.app={workspace:{getActiveViewOfType:()=>({getMode:()=> 'source',containerEl:{contains:t=>t===target},editor})}};
  const event={target,button:0,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;}};
  p.click(event);
  assert.equal(lines[1],'  - [!] clicked');assert.equal(lines[0],'- [ ] other');assert.equal(event.stopped,true);
  p.settings.ClickCycle='native';const native={...event,defaultPrevented:false,stopped:false};p.click(native);assert.equal(native.stopped,false);
});

test('reordering changes forward and reverse cycles and preserves colors', async () => {
  const p = await plugin({AdditionalStates:[{value:'!',isEnabled:true,color:'#123456'},{value:'i',isEnabled:true}]});
  await p.tab.moveState(0,1);
  assert.equal(p.saved.AdditionalStates[1].value,'!');
  assert.equal(p.saved.AdditionalStates[1].color,'#123456');
  await p.tab.moveState(0,-1);
  const e = new Editor(['- [ ] task']);
  p.commands['toggle-additional-states'](e);
  assert.equal(e.lines[0],'- [i] task');
  p.commands['toggle-additional-states-reverse'](e);
  assert.equal(e.lines[0],'- [ ] task');
});
function checkboxElement(state) {
  const values = new Map(), classes = new Set();
  return {state,values,classes,closest(){return {getAttribute:()=>this.state};},
    style:{setProperty:(k,v)=>values.set(k,v),removeProperty:k=>values.delete(k)},
    classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}};
}
test('colors use static CSS variables, validate values and follow rendered states', async () => {
  const p = await plugin({AdditionalStates:[{value:'"',isEnabled:true,color:'#123456'},{value:'!',isEnabled:true,color:'red; }'}]});
  assert.equal(p.settings.AdditionalStates[1].color,undefined);
  const el=checkboxElement('"');
  p.elements.push(el);
  p.mutate();
  assert.equal(el.values.get('--mscs-checkbox-color'),'#123456');
  assert.equal(el.classes.has('mscs-custom-color'),true);
  el.state='!';
  p.mutate();
  assert.equal(el.values.size,0);
  assert.equal(el.classes.size,0);
  el.state='"';
  p.mutate();
  delete p.settings.AdditionalStates[0].color;
  await p.saveSettings();
  assert.equal(el.values.size,0);
  assert.equal(el.classes.size,0);
});
test('unload removes color overrides and stops observing', async () => {
  const p=await plugin({AdditionalStates:[{value:'!',isEnabled:true,color:'#abcdef'}]});
  const el=checkboxElement('!');
  p.elements.push(el);
  p.mutate();
  assert.equal(el.values.size,1);
  p.onunload();
  assert.equal(el.values.size,0);
  p.mutate();
  assert.equal(el.values.size,0);
});
test('no dynamically injected stylesheet in runtime source',()=>{
  const source=fs.readFileSync('src/main.ts','utf8');
  assert.doesNotMatch(source,/create(?:Element|El)\s*\(\s*["']style["']/);
  assert.match(fs.readFileSync('styles.css','utf8'),/var\(--mscs-checkbox-color\)/);
});
