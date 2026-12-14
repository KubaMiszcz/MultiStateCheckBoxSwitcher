import { Editor, Plugin } from "obsidian";
import { DEFAULT_SETTINGS, MultiStateCheckBoxSwitcherSettings, SettingTab } from "./SettingsTab";

const checkbox = /^([ \t]*- \[)([^\r\n])\](?=[ \t]|$)/;
const primary = [" ", "/", "x"];

export default class MultiStateCheckBoxSwitcherPlugin extends Plugin {
    settings: MultiStateCheckBoxSwitcherSettings;

    async onload() {
        await this.loadSettings();
        this.validateSettings();
        this.addSettingTab(new SettingTab(this.app, this));
        this.addCommand({
            id: "toggle-three-state",
            name: "Toggle 3-state checkbox",
            editorCallback: (editor) => this.toggle(editor, "primary"),
        });
        this.addCommand({
            id: "toggle-additional-states",
            name: "Toggle Additional states",
            editorCallback: (editor) => this.toggle(editor, "additional"),
        });
        this.addCommand({
            id: "toggle-all-states",
            name: "Toggle All states",
            editorCallback: (editor) => this.toggle(editor, "all"),
        });
    }

    private toggle(editor: Editor, mode: "primary" | "additional" | "all") {
        const anchor = editor.getCursor("anchor");
        const head = editor.getCursor("head");
        const from = editor.getCursor("from");
        const to = editor.getCursor("to");
        const insertions = new Map<number, number>();
        for (let lineNo = from.line; lineNo <= to.line; lineNo++) {
            const line = editor.getLine(lineNo);
            const match = checkbox.exec(line);
            let next = line;
            if (match) {
                const state = match[2];
                const additional = this.settings.AdditionalStates.filter(s => s.isEnabled && s.value.length === 1 && s.value !== " ").map(s => s.value);
                const states = mode === "primary" ? primary :
                    mode === "all" ? Array.from(new Set([...primary, ...additional])) :
                    [" ", ...Array.from(new Set(additional))];
                const idx = states.indexOf(state);
                const value = idx === -1
                    ? (mode === "additional" ? (states[1] ?? " ") : " ")
                    : states[(idx + 1) % states.length];
                const offset = match[1].length;
                next = line.slice(0, offset) + value + line.slice(offset + 1);
            } else if (mode !== "additional") {
                const indent = /^[ \t]*/.exec(line)![0].length;
                next = line.slice(0, indent) + "- [ ] " + line.slice(indent);
                insertions.set(lineNo, indent);
            }
            if (next !== line) editor.setLine(lineNo, next);
        }
        const translate = (pos: {line: number; ch: number}) => {
            const offset = insertions.get(pos.line);
            return {line: pos.line, ch: offset !== undefined && pos.ch >= offset ? pos.ch + 6 : pos.ch};
        };
        editor.setSelection(translate(anchor), translate(head));
    }

    private validateSettings() {
        this.settings.AdditionalStates.forEach(s => {
            if (s.isEnabled && s.value?.trim().length < 1) s.value = " ";
            if (s.value?.length > 1) s.value = s.value[0];
        });
    }

    async loadSettings() {
        const saved = await this.loadData();
        const states = Array.isArray(saved?.AdditionalStates) ? saved.AdditionalStates : DEFAULT_SETTINGS.AdditionalStates;
        this.settings = { AdditionalStates: states.map((s: { value: string; isEnabled: boolean }) => ({ ...s })) };
    }

    async saveSettings() {
        this.validateSettings();
        await this.saveData(this.settings);
    }
}
