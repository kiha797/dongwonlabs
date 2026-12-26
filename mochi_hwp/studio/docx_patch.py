"""모찌Docs에 .docx 열기 · 저장을 붙인다 (artcraft_kit/apply.py 의 apply_hwp 가 부른다)

열기: .docx → (docx/read.ts) → .hwpx 바이트 → 원래 편집기가 연다
저장: 편집기가 만든 .hwpx 바이트 → (docx/write.ts) → .docx
"""
import os
import shutil

HERE = os.path.dirname(os.path.abspath(__file__))
MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def apply_docx(root, st, edit):
    dst = os.path.join(root, st, "src", "docx")
    if os.path.isdir(dst):
        shutil.rmtree(dst)
    shutil.copytree(os.path.join(HERE, "docx"), dst)

    def ed(rel, old, new, count=1):
        edit(root, f"{st}/{rel}", old, new, count)

    # ---- 저장 형식 ----
    f = "src/command/save-format.ts"
    ed(f, "export type SaveFormat = 'hml' | 'hwp' | 'hwpx';", "export type SaveFormat = 'hml' | 'hwp' | 'hwpx' | 'docx';")
    ed(f, "extension: '.hml' | '.hwp' | '.hwpx';", "extension: '.hml' | '.hwp' | '.hwpx' | '.docx';")
    ed(f, "'application/x-hwp' | 'application/hwp+zip';", f"'application/x-hwp' | 'application/hwp+zip'\n    | '{MIME}';")
    ed(f, "      accept: { 'application/hwp+zip': ['.hwpx'] },\n    },\n  },\n",
       "      accept: { 'application/hwp+zip': ['.hwpx'] },\n    },\n  },\n"
       "  docx: {\n    extension: '.docx',\n"
       f"    mimeType: '{MIME}',\n"
       "    pickerType: {\n      description: 'DOCX 문서',\n"
       f"      accept: {{ '{MIME}': ['.docx'] }},\n    }},\n  }},\n")

    f = "src/command/save-target.ts"
    ed(f, "function saveFormatForFileName(", "/** 모찌Docs가 직접 만들어 저장한 .docx — 다시 저장할 때 묻지 않고 그대로 덮어쓴다 */\n"
       "const ownDocxHandles = new WeakSet<object>();\n\n"
       "export function markDocxSaveHandle(handle: NamedSaveHandle | null): void {\n"
       "  if (handle) ownDocxHandles.add(handle);\n}\n\n"
       "export function saveFormatForFileName(")
    ed(f, "  if (normalized.endsWith('.hwp')) return 'hwp';\n",
       "  if (normalized.endsWith('.hwp')) return 'hwp';\n  if (normalized.endsWith('.docx')) return 'docx';\n")
    ed(f, "(hwp|hwpx|hml)$", "(hwp|hwpx|hml|docx)$", 2)
    ed(f, "  return target.forceSaveAs || (", "  if (target.format === 'docx') return false;\n  return target.forceSaveAs || (")
    ed(f, "  const convertedTarget = currentHandle?.name ?? fileName;\n",
       "  const convertedTarget = currentHandle?.name ?? fileName;\n"
       "  const namedFormat = sourceFormat === 'hml' ? null : saveFormatForFileName(convertedTarget);\n"
       "  if (namedFormat === 'docx') {\n"
       "    // 밖에서 만든 .docx 원본은 바로 덮어쓰지 않고, 처음 한 번은 저장할 곳을 고르게 한다\n"
       "    return {\n"
       "      format: 'docx',\n"
       "      forceSaveAs: !(currentHandle && ownDocxHandles.has(currentHandle)),\n"
       "      suggestedName: fileNameForFormat(fileName, 'docx'),\n"
       "    };\n"
       "  }\n")
    ed(f, "    : null;\n  const format: SaveFormat = convertedFormat\n",
       "    : namedFormat === 'hml' ? null : namedFormat;\n  const format: SaveFormat = convertedFormat\n")

    f = "src/command/save-document-format.ts"
    ed(f, "  if (format === 'hml') return exporter.exportHml();\n",
       "  if (format === 'docx') throw new Error('DOCX는 createSavePayload에서 변환한다.');\n"
       "  if (format === 'hml') return exporter.exportHml();\n")
    ed(f, "Exclude<SaveFormat, 'hml'>", "Exclude<SaveFormat, 'hml' | 'docx'>", 2)

    f = "src/command/file-system-access.ts"
    ed(f, "  'application/hwp+zip': ['.hwpx'],\n", f"  'application/hwp+zip': ['.hwpx'],\n  '{MIME}': ['.docx'],\n")
    ed(f, "description: 'HWP/HWPX/HML 문서'", "description: '문서 (HWP · HWPX · DOCX · HML)'")
    ed(f, "(hwp|hwpx|hml)$", "(hwp|hwpx|hml|docx)$")
    ed(f, "'.hml' | '.hwp' | '.hwpx'", "'.hml' | '.hwp' | '.hwpx' | '.docx'", 2)

    ed("src/command/print-pages.ts", "(hwp|hwpx|hml)$", "(hwp|hwpx|hml|docx)$")
    ed("src/command/export-html.ts", "|html?|doc)$", "|html?|docx?)$")
    ed("src/recovery/recovery-format.ts", "ext === '.hwpx' ||", "ext === '.hwpx' || ext === '.docx' ||")

    # ---- 「다른 이름으로 저장」 창: 파일 형식 고르기 ----
    f = "src/ui/save-as-dialog.ts"
    ed(f, "  fileName: string;\n  configurePassword: boolean;\n", "  fileName: string;\n  configurePassword: boolean;\n  format: SaveFormat;\n")
    ed(f, "  private resolve!: (value: SaveAsDialogResult | null) => void;\n",
       "  private resolve!: (value: SaveAsDialogResult | null) => void;\n  private passwordArea: HTMLElement[] = [];\n")
    ed(f, "private readonly format: SaveFormat,", "private format: SaveFormat,")
    ed(f, "    body.appendChild(this.input);\n",
       "    body.appendChild(this.input);\n\n"
       "    if (this.format !== 'hml') {\n"
       "      const typeLabel = document.createElement('label');\n"
       "      typeLabel.textContent = t('dialog.saveAs.format.label');\n"
       "      typeLabel.htmlFor = 'save-as-format';\n"
       "      typeLabel.style.cssText = 'display:block;margin:12px 0 6px;font-size:13px';\n"
       "      const select = document.createElement('select');\n"
       "      select.id = 'save-as-format';\n"
       "      select.style.cssText = 'width:100%;height:28px;box-sizing:border-box;border:1px solid #b4b4b4;font-size:13px';\n"
       "      for (const k of ['hwp', 'hwpx', 'docx'] as const) {\n"
       "        const option = document.createElement('option');\n"
       "        option.value = k;\n"
       "        option.textContent = t(`dialog.saveAs.format.${k}`);\n"
       "        option.selected = k === this.format;\n"
       "        select.appendChild(option);\n"
       "      }\n"
       "      const sync = (): void => {\n"
       "        this.format = select.value as SaveFormat;\n"
       "        this.input.value = this.input.value.replace(/\\.(hwp|hwpx|docx)$/i, '');\n"
       "        for (const node of this.passwordArea) node.style.display = this.format === 'docx' ? 'none' : '';\n"
       "      };\n"
       "      select.addEventListener('change', sync);\n"
       "      body.append(typeLabel, select);\n"
       "      queueMicrotask(sync);\n"
       "    }\n")
    ed(f, "      body.appendChild(note);\n", "      body.appendChild(note);\n      this.passwordArea.push(note);\n")
    ed(f, "      body.appendChild(passwordButton);\n", "      body.appendChild(passwordButton);\n      this.passwordArea.push(passwordButton);\n")
    ed(f, "        body.appendChild(plaintextButton);\n", "        body.appendChild(plaintextButton);\n        this.passwordArea.push(plaintextButton);\n")
    ed(f, "configurePassword: true });", "configurePassword: true, format: this.format });")
    ed(f, "configurePassword: false });", "configurePassword: false, format: this.format });")
    ed(f, "configurePassword: this.inheritPassword });", "configurePassword: this.inheritPassword && this.format !== 'docx', format: this.format });")

    # ---- 저장 명령 ----
    f = "src/command/commands/file.ts"
    ed(f, "  markConvertedHmlSaveHandle,\n", "  markConvertedHmlSaveHandle,\n  markDocxSaveHandle,\n  saveFormatForFileName,\n")
    ed(f, "import { SAVE_FORMAT_DETAILS } from '@/command/save-format';\n",
       "import { SAVE_FORMAT_DETAILS } from '@/command/save-format';\nimport { hwpxToDocx } from '../../docx/write.ts';\n")
    ed(f, ".replace(/\\.(hwp|hwpx|hml)$/i, '');", ".replace(/\\.(hwp|hwpx|hml|docx)$/i, '');")
    ed(f, "  if (sourceFormat !== 'hml') return sourceFormat === 'hwpx' ? 'hwpx' : 'hwp';\n",
       "  if (sourceFormat !== 'hml') {\n"
       "    const named = saveFormatForFileName(services.wasm.currentFileHandle?.name ?? services.wasm.fileName);\n"
       "    if (named && named !== 'hml') return named;\n"
       "    return sourceFormat === 'hwpx' ? 'hwpx' : 'hwp';\n"
       "  }\n")
    ed(f, "  contentLoss: ContentLossReport | null;\n}\n\nfunction createSavePayload(",
       "  contentLoss: ContentLossReport | null;\n  /** .docx로 옮기지 못했거나 모양이 달라질 수 있는 항목 이름 */\n  notes: string[];\n}\n\n"
       "function showDocxNotes(notes: string[]): void {\n"
       "  if (!notes.length) return;\n"
       "  showToast({\n"
       "    message: t('command.file.docxNotes.message', { p1: notes.join(', ') }),\n"
       "    durationMs: 0,\n"
       "    confirmLabel: t('command.file.showExportContentLoss.message'),\n"
       "  });\n"
       "}\n\n"
       "async function createSavePayload(")
    ed(f, "  password?: string,\n): SavePayload {\n",
       "  password?: string,\n): Promise<SavePayload> {\n"
       "  if (format === 'docx') {\n"
       "    if (password !== undefined) requirePasswordSaveFormat(format);\n"
       "    const source = services.wasm.exportHwpxWithReport();\n"
       "    const { bytes, notes } = await hwpxToDocx(source.bytes);\n"
       "    return {\n"
       "      blob: new Blob([bytes as unknown as BlobPart], { type: SAVE_FORMAT_DETAILS.docx.mimeType }),\n"
       "      contentLoss: source.contentLoss,\n"
       "      notes,\n"
       "    };\n"
       "  }\n")
    ed(f, "    contentLoss: artifact.contentLoss,\n  };\n", "    contentLoss: artifact.contentLoss,\n    notes: [],\n  };\n")
    ed(f, "Exclude<SaveFormat, 'hml'> {\n  if (format === 'hml') {", "Exclude<SaveFormat, 'hml' | 'docx'> {\n  if (format === 'hml' || format === 'docx') {")
    ed(f, "= createSavePayload(", "= await createSavePayload(", 2)
    ed(f, "  if (sourceFormat === 'hml') markConvertedHmlSaveHandle(result.handle);\n",
       "  if (sourceFormat === 'hml') markConvertedHmlSaveHandle(result.handle);\n"
       "  if (saveFormat === 'docx') markDocxSaveHandle(result.handle);\n")
    ed(f, "interface SaveAsOptions {\n  fileName: string;\n", "interface SaveAsOptions {\n  fileName: string;\n  format: SaveFormat;\n")
    ed(f, "  if (protectedDoc && format === 'hml') {\n    const confirmed = await showConfirm(\n      '보호 해제',\n      'HML 형식은",
       "  if (protectedDoc && (selection.format === 'hml' || selection.format === 'docx')) {\n    const confirmed = await showConfirm(\n      '보호 해제',\n      '이 형식은")
    ed(f, "{ fileName: selection.fileName, password: null }", "{ fileName: selection.fileName, format: selection.format, password: null }", 2)
    ed(f, "{ fileName: selection.fileName, password };", "{ fileName: selection.fileName, format: selection.format, password };")
    ed(f, "async function saveAsFormat(services: CommandServices, format: SaveFormat): Promise<void> {",
       "async function saveAsFormat(services: CommandServices, initialFormat: SaveFormat): Promise<void> {")
    ed(f, "    const options = await promptSaveAsOptions(services, format);\n    if (options === null) return;\n",
       "    const options = await promptSaveAsOptions(services, initialFormat);\n    if (options === null) return;\n    const format = options.format;\n")
    ed(f, "    if (result === 'cancelled') return;\n", "    if (result === 'cancelled') return;\n    showDocxNotes(payload.notes);\n")
    ed(f, "    if (result === 'cancelled') return 'cancelled';\n", "    if (result === 'cancelled') return 'cancelled';\n    showDocxNotes(payload.notes);\n")
    ed(f, "        target.forceSaveAs,\n        services.wasm.currentFileHandle,\n",
       "        target.forceSaveAs,\n        // .docx 원본을 저장 창에서 직접 고르면 덮어쓸 수 있게 한다 (운영체제가 한 번 더 묻는다)\n"
       "        target.format === 'docx' && target.forceSaveAs ? null : services.wasm.currentFileHandle,\n")
    ed(f, "      await saveAsFormat(services, 'hwpx');\n    },\n  },\n",
       "      await saveAsFormat(services, 'hwpx');\n    },\n  },\n"
       "  {\n    id: 'file:save-as-docx',\n    label: t('command.file.saveAsDocx.registryLabel'),\n"
       "    canExecute: (ctx) => ctx.hasDocument,\n    async execute(services) {\n"
       "      await saveAsFormat(services, 'docx');\n    },\n  },\n")

    # ---- 열기 ----
    f = "src/main.ts"
    ed(f, "    const docInfo = await loadDocumentForOpen(data, fileName);\n",
       "    let docxNotes: string[] = [];\n"
       "    const fromDocx = isDocxFile(data, fileName);\n"
       "    if (fromDocx) {\n"
       "      const converted = await docxToHwpx(data);\n"
       "      data = converted.bytes;\n"
       "      docxNotes = converted.notes;\n"
       "    }\n"
       "    const docInfo = await loadDocumentForOpen(data, fileName);\n")
    ed(f, "        fileName: wasm.fileName,\n        sourceFormat: wasm.getSourceFormat(),\n        handle: fileHandle,\n",
       "        fileName: wasm.fileName,\n        sourceFormat: fromDocx ? 'docx' : wasm.getSourceFormat(),\n        handle: fileHandle,\n")
    ed(f, "      suppressDialogs: options.suppressDialogs,\n    });\n  });\n}\n\nconst RECENT_SUBMENU",
       "      suppressDialogs: options.suppressDialogs || fromDocx,\n    });\n"
       "    if (docxNotes.length) {\n"
       "      showToast({ message: t('main.docxNotes.message', { p1: docxNotes.join(', ') }), durationMs: 8000 });\n"
       "    }\n  });\n}\n\nconst RECENT_SUBMENU")
    ed(f, "HWP/HWPX/HML 파일만 지원합니다.", "HWP · HWPX · DOCX · HML 파일만 지원합니다. 옛 형식(.doc)은 .docx로 바꿔 저장한 뒤 열어 주세요.", 2)
    ed(f, "HWP/HWPX/HML 파일 또는 이미지 파일만 지원합니다.", "HWP · HWPX · DOCX · HML 파일 또는 이미지 파일만 지원합니다. 옛 형식(.doc)은 .docx로 바꿔 저장한 뒤 열어 주세요.")
    first_import(root, st, f)
    ed("src/core/document-signature.ts", "실제 HWP/HWPX/HML 파일이", "실제 HWP/HWPX/DOCX/HML 파일이", 2)

    # ---- 메뉴 · 문구 ----
    line = '<div class="md-item disabled" data-cmd="file:save-as-hwpx"><span class="md-icon"></span><span class="md-label" data-i18n="command.file.saveAsHwpx.label">HWPX 형식으로 저장...</span></div>\n'
    ed("index.html", line, line + "          " + line.replace("save-as-hwpx", "save-as-docx").replace("saveAsHwpx", "saveAsDocx").replace("HWPX", "DOCX"))
    ed("index.html", "Word 문서(.doc)로 내보내기", "문서(.doc)로 내보내기")
    ed("index.html", "Word가 열 수 있는 HTML 기반", "HTML 기반")
    ed("index.html", 'accept=".hwp,.hwpx,.hml,', 'accept=".hwp,.hwpx,.docx,.hml,')
    ed("src/ui/chrome-mode.ts", "  'file:save-as-hwpx',\n", "  'file:save-as-hwpx',\n  'file:save-as-docx',\n")
    words = {
        "ko": ('HWPX 형식으로 저장', {
            "command.file.saveAsDocx.label": "DOCX 형식으로 저장...",
            "command.file.saveAsDocx.registryLabel": "DOCX 형식으로 저장",
            "command.file.docxNotes.message": "저장했습니다. DOCX로 옮기면서 빠지거나 모양이 달라질 수 있는 항목: {p1}",
            "main.docxNotes.message": "DOCX 문서를 열었습니다. 빠지거나 모양이 달라질 수 있는 항목: {p1}",
            "dialog.saveAs.format.label": "파일 형식",
            "dialog.saveAs.format.hwp": "HWP 문서 (.hwp)",
            "dialog.saveAs.format.hwpx": "HWPX 문서 (.hwpx)",
            "dialog.saveAs.format.docx": "DOCX 문서 (.docx)",
        }),
        "en": ('Save as HWPX', {
            "command.file.saveAsDocx.label": "Save as DOCX...",
            "command.file.saveAsDocx.registryLabel": "Save as DOCX",
            "command.file.docxNotes.message": "Saved. These items may be missing or look different in DOCX: {p1}",
            "main.docxNotes.message": "DOCX document opened. These items may be missing or look different: {p1}",
            "dialog.saveAs.format.label": "File format",
            "dialog.saveAs.format.hwp": "HWP document (.hwp)",
            "dialog.saveAs.format.hwpx": "HWPX document (.hwpx)",
            "dialog.saveAs.format.docx": "DOCX document (.docx)",
        }),
    }
    for loc, (label, items) in words.items():
        key = f'  "command.file.saveAsHwpx.registryLabel": "{label}",\n'
        ed(f"src/i18n/locales/{loc}.ts", key, key + "".join(f'  "{k}": "{v}",\n' for k, v in items.items()))


def first_import(root, st, rel):
    p = os.path.join(root, st, rel)
    with open(p, encoding="utf-8", newline="") as h:
        s = h.read()
    with open(p, "w", encoding="utf-8", newline="") as h:
        h.write("import { docxToHwpx, isDocxFile } from './docx/read.ts';\n" + s)
