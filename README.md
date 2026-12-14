# Obsidian Plugin - Multi State CheckBox Switcher
It works with theme eg. [Things](https://github.com/colineckert/obsidian-things) which presents states with pretty icons

This is a plugin which handle with 3-state checkbox
- `- [ ]` unchecked
- `- [/]` partially done
- `- [x]` done

and multistate checkboxes (customizable) [Quick Reference](https://github.com/colineckert/obsidian-things/blob/main/assets/checkbox-styles.png) with defaults as follows:
`- [!] `, ` - [?] `, ` - [i] `, ` - [>] `, ` - [<] `, ` - [f] `, ` - [I] `, ` - [k] `, ` - [u] `, ` - [d] `, ` - [3] `, ` - [6]`

## ![Quick Reference](/resources/checkbox-styles.png)

## Features:
- [x] toggle empty line
- [x] handle with multiline selection

## Commands and settings

- **Toggle 3-state checkbox**: cycles unchecked, partial and checked; custom states return to unchecked.
- **Toggle Additional states**: cycles enabled additional states and unchecked.
- **Toggle All states**: cycles primary and enabled additional states without duplicates.
- **Toggle Additional states (reverse)** and **Toggle All states (reverse)**: cycle backwards through the same enabled states.
- **Checkbox click behavior**: choose native toggle (default), additional states, or all states in the editor. Reading view retains native behavior.
- Add or remove additional states in plugin settings. Existing settings and hotkeys are retained.

## Installation and usage

In Obsidian, open Settings → Community plugins → Browse, search for Multi State CheckBox Switcher, install and enable it. Assign commands in Settings → Hotkeys. Place the cursor on a task or select multiple lines, then invoke a toggle command.

In plugin settings, use the up/down arrows to reorder additional states. Optional per-state colors override checkbox backgrounds in compatible themes; Reset color restores the theme default.

## Development

Use Node.js 22, then run `npm ci` and `npm test` (includes type checking and production build).
CI runs on pushes and pull requests. To publish, update the version in the manifest, package metadata and versions.json, merge the tested changes, then push a matching version tag (without a v prefix). The release workflow tests and builds the assets directly from source and publishes GitHub provenance attestations.

## Feedback
Report bugs and feature requests through GitHub Issues.
