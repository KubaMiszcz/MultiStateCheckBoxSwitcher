import { Editor, MarkdownView, Plugin } from "obsidian";
import { DEFAULT_SETTINGS, MultiStateCheckBoxSwitcherSettings, SettingTab } from "./SettingsTab";

const checkbox = /^([ \t]*- \[)([^\r\n])\](?=[ \t]|$)/;
type Mode = "primary" | "additional" | "all";
const primary = [" ", "/", "x"];

export default class MultiStateCheckBoxSwitcherPlugin extends Plugin {
    settings: MultiStateCheckBoxSwitcherSettings;
    private colored = new Set<HTMLElement>();
    private colorObserver?: MutationObserver;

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
        this.addCommand({
            id: "toggle-additional-states-reverse",
            name: "Toggle Additional states (reverse)",
            editorCallback: editor => this.toggle(editor, "additional", -1),
        });
        this.addCommand({
            id: "toggle-all-states-reverse",
            name: "Toggle All states (reverse)",
            editorCallback: editor => this.toggle(editor, "all", -1),
        });
        this.registerDomEvent(document, "click", event => this.handleCheckboxClick(event), true);
        this.refreshColors();
    }

    onunload() {
        this.colorObserver?.disconnect();
        this.colorObserver = undefined;
        for (const el of this.colored) this.clearColor(el);
        this.colored.clear();
    }

    private clearColor(el: HTMLElement) {
        el.classList.remove("mscs-custom-color");
        el.style.removeProperty("--mscs-checkbox-color");
    }

    private refreshColors() {
        const colors = new Map<string, string>();
        for (const s of this.settings.AdditionalStates) {
            if (s.isEnabled && s.value.length === 1 && s.value !== " " && s.color && /^#[0-9a-f]{6}$/i.test(s.color)) colors.set(s.value, s.color);
        }
        if (!colors.size) {
            this.colorObserver?.disconnect();
            this.colorObserver = undefined;
            for (const el of this.colored) this.clearColor(el);
            this.colored.clear();
            return;
        }
        if (!this.colorObserver) {
            this.colorObserver = new MutationObserver(() => this.refreshColors());
            this.colorObserver.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ["data-task"]});
        }
        const current = new Set<HTMLElement>();
        const selector = ".markdown-preview-view li.task-list-item[data-task] > input.task-list-item-checkbox, .markdown-source-view .HyperMD-task-line[data-task] input.task-list-item-checkbox";
        document.querySelectorAll<HTMLElement>(selector).forEach(el => {
            const state = el.closest("[data-task]")?.getAttribute("data-task");
            const color = colors.get(state || "");
            if (!color) return;
            current.add(el);
            el.style.setProperty("--mscs-checkbox-color", color);
            el.classList.add("mscs-custom-color");
        });
        for (const el of this.colored) if (!current.has(el)) this.clearColor(el);
        this.colored = current;
    }

    private nextState(state: string, mode: Mode, direction = 1): string {
        const additional = this.settings.AdditionalStates.filter(s => s.isEnabled && s.value.length === 1 && s.value !== " ").map(s => s.value);
        const states = mode === "primary" ? primary :
            mode === "all" ? Array.from(new Set([...primary, ...additional])) :
            [" ", ...Array.from(new Set(additional))];
        const idx = states.indexOf(state);
        return idx === -1
            ? (mode === "additional" ? (direction < 0 ? states[states.length - 1] : (states[1] ?? " ")) : " ")
            : states[(idx + direction + states.length) % states.length];
    }

    private handleCheckboxClick(event: MouseEvent) {
        if (this.settings.ClickCycle === "native" || event.defaultPrevented || event.button !== 0 ||
            event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        const target = event.target as HTMLElement | null;
        if (!target?.matches?.("input.task-list-item-checkbox")) return;
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || view.getMode() !== "source" || !view.containerEl.contains(target)) return;
        // The editor's CodeMirror view is optional; do not intercept if mapping is unavailable.
        const cm = (view.editor as unknown as { cm?: { posAtDOM(node: Node): number; dom: HTMLElement } }).cm;
        if (!cm || !cm.dom.contains(target)) return;
        let pos: { line: number; ch: number };
        try { pos = view.editor.offsetToPos(cm.posAtDOM(target)); } catch { return; }
        const line = view.editor.getLine(pos.line);
        const match = checkbox.exec(line);
        if (!match) return;
        const value = this.nextState(match[2], this.settings.ClickCycle);
        const offset = match[1].length;
        event.preventDefault();
        event.stopImmediatePropagation();
        // Change just the state character, preserving text and editor selection.
        if (value !== match[2]) view.editor.replaceRange(value, {line: pos.line, ch: offset}, {line: pos.line, ch: offset + 1});
    }

    private toggle(editor: Editor, mode: Mode, direction = 1) {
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
                const value = this.nextState(state, mode, direction);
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
            if (s.color && !/^#[0-9a-f]{6}$/i.test(s.color)) delete s.color;
        });
    }

    async loadSettings() {
        const saved = await this.loadData();
        const states = Array.isArray(saved?.AdditionalStates) ? saved.AdditionalStates : DEFAULT_SETTINGS.AdditionalStates;
        this.settings = { AdditionalStates: states.map((s: { value: string; isEnabled: boolean }) => ({ ...s })), ClickCycle: saved?.ClickCycle === "additional" || saved?.ClickCycle === "all" ? saved.ClickCycle : "native" };
    }

    async saveSettings() {
        this.validateSettings();
        await this.saveData(this.settings);
        this.refreshColors();
    }
}
