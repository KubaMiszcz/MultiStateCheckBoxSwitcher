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
- Add or remove additional states in plugin settings. Existing settings and hotkeys are retained.

## Development

Use Node.js 22, then run `npm ci` and `npm test` (includes type checking and production build).
CI runs on pushes and pull requests. To publish, update the version in the manifest, package metadata and versions.json, merge the tested changes, then push a matching version tag (without a v prefix).

## TODO:
- [ ] add switching reverse
