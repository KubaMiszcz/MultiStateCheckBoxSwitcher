const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
class Plugin {
  constructor() { this.commands = {}; }
  async loadData() { return this.saved; }
  addSettingTab() {}
  addCommand(command) { this.commands[command.id] = command.editorCallback; }
}
class PluginSettingTab {}
async function plugin(saved) {
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync('main.js', 'utf8'), {
    module, exports: module.exports,
    require: name => { if (name === 'obsidian') return { Plugin, PluginSettingTab }; throw Error(name); }
  });
  const instance = new module.exports.default();
  instance.saved = saved;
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
