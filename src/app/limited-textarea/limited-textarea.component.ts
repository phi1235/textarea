import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  Input,
  ViewChild,
  forwardRef,
} from '@angular/core';
import {
  ControlValueAccessor,
  FormsModule,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

/**
 * LimitedTextareaComponent
 *
 * Textarea giới hạn theo rule N dòng × M ký tự/dòng.
 * Mặc định: 4 dòng × 35 ký tự (format 4*35x).
 * Khi user nhập vượt quá → chặn không cho nhập (revert về giá trị hợp lệ trước đó).
 *
 * Hỗ trợ [(ngModel)] và formControl thông qua ControlValueAccessor.
 */
@Component({
  selector: 'app-limited-textarea',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => LimitedTextareaComponent),
      multi: true,
    },
  ],
  templateUrl: './limited-textarea.component.html',
  styleUrls: ['./limited-textarea.component.scss'],
})
export class LimitedTextareaComponent implements ControlValueAccessor {
  /** Số dòng tối đa. Mặc định 4. */
  @Input() maxLines = 4;
  /** Số ký tự tối đa mỗi dòng. Mặc định 35. */
  @Input() maxCharsPerLine = 35;
  @Input() placeholder = '';
  @Input() label = '';
  @Input() inputId = `lt-${Math.random().toString(36).slice(2, 9)}`;

  @ViewChild('ta', { static: true })
  private taRef!: ElementRef<HTMLTextAreaElement>;

  value = '';
  disabled = false;
  touched = false;
  private isComposing = false;
  private lastStableValue = '';

  private onChange: (v: string) => void = () => {};
  private onTouched: () => void = () => {};

  // ---- ControlValueAccessor ----
  writeValue(v: string | null): void {
    this.value = this.format(v ?? '');
    this.lastStableValue = this.value;
  }
  registerOnChange(fn: (v: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }

  // ---- Counters ----
  get lines(): string[] {
    return this.value.split('\n');
  }
  get currentLines(): number {
    return this.lines.length;
  }
  get currentLineLength(): number {
    const ta = this.taRef?.nativeElement;
    if (!ta) return this.lines[this.lines.length - 1]?.length ?? 0;
    const pos = ta.selectionStart ?? this.value.length;
    const before = this.value.slice(0, pos);
    const lastNl = before.lastIndexOf('\n');
    return pos - (lastNl + 1);
  }
  get maxChars(): number {
    return this.maxLines * this.maxCharsPerLine;
  }
  get totalChars(): number {
    return this.value.replace(/\n/g, '').length;
  }
  get excessChars(): number {
    return Math.max(0, this.totalChars - this.maxChars);
  }
  get excessLines(): number {
    return Math.max(0, this.currentLines - this.maxLines);
  }
  get isInvalid(): boolean {
    return !this.isValid(this.value);
  }

  // ---- Validation ----
  private isValid(v: string): boolean {
    const lines = v.split('\n');
    if (lines.length > this.maxLines) return false;
    for (const line of lines) {
      if (line.length > this.maxCharsPerLine) return false;
    }
    return true;
  }

  /**
   * Word-wrap "cắt tròn từ": khi 1 dòng > maxCharsPerLine thì xuống dòng mới
   * tại biên từ (whitespace), không cắt giữa từ. Nếu 1 từ dài hơn maxCharsPerLine
   * (không thể wrap theo từ) thì buộc phải cắt cứng để không vỡ layout.
   * Giữ nguyên các dấu xuống dòng do user gõ (Enter).
   */
  private wrap(text: string): string {
    const W = this.maxCharsPerLine;
    const segments = text.replace(/\r\n?/g, '\n').split('\n');
    const out: string[] = [];

    for (const seg of segments) {
      if (seg.length <= W) {
        out.push(seg);
        continue;
      }
      // Tách giữ lại whitespace để có thể tái tạo khoảng trắng
      const tokens = seg.split(/(\s+)/).filter((t) => t.length > 0);
      let cur = '';

      const pushHardBreak = (word: string): string => {
        // Từ quá dài hơn W → cắt cứng từng đoạn W ký tự, trả về phần dư
        let rem = word;
        while (rem.length > W) {
          out.push(rem.slice(0, W));
          rem = rem.slice(W);
        }
        return rem;
      };

      for (const tk of tokens) {
        const isSpace = /^\s+$/.test(tk);

        if ((cur + tk).length <= W) {
          cur += tk;
          continue;
        }

        if (isSpace) {
          // Hết chỗ cho space → xuống dòng, bỏ space dư
          out.push(cur);
          cur = '';
          continue;
        }

        // Là từ → wrap xuống dòng mới
        if (cur.length > 0) {
          out.push(cur.replace(/\s+$/, ''));
          cur = '';
        }
        cur = tk.length > W ? pushHardBreak(tk) : tk;
      }
      out.push(cur);
    }

    return out.join('\n');
  }

  /** Áp dụng format 35 ký tự/dòng, không tự cắt mất dòng vượt để user tự xử lý. */
  private format(v: string): string {
    return this.wrap(v)
      .split('\n')
      .map((line) => line.slice(0, this.maxCharsPerLine))
      .join('\n');
  }

  /**
   * Chuẩn hoá ký tự: bỏ dấu tiếng Việt + IN HOA.
   * - NFD decompose để tách dấu, loại bỏ combining marks (U+0300–U+036F).
   * - Thay riêng đ/Đ → D (NFD không decompose ký tự này).
   * - Thay ký tự đặc biệt theo rule nghiệp vụ.
   * - Ký tự không phải A-Z, 0-9, space, các dấu câu cơ bản và \n sẽ bị loại.
   */
  private toAsciiUpper(s: string): string {
    return s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/%/g, 'PCT')
      .replace(/@/g, 'AT')
      .replace(/&/g, 'AND')
      .replace(/>/g, 'MORE')
      .replace(/</g, 'LESS')
      .replace(/=/g, 'EQUAL')
      .toUpperCase()
      .replace(/[^A-Z0-9 \n.,\-_/()'"]/g, '');
  }

  private normalizeSpacing(s: string): string {
    return s
      .replace(/\r\n?/g, '\n')
      .split('\n')
      .map((line) => line.replace(/[^\S\n]+/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Khi user nhập/paste, chỉ cho phép:
   * - chữ cái (kể cả đang gõ tiếng Việt qua IME)
   * - số
   * - space / newline
   * - 6 ký tự special được phép thay thế khi blur: % @ & > < =
   */
  private sanitizeInteractiveInput(s: string): string {
    return s
      .replace(/\r\n?/g, '\n')
      .replace(/[^\p{L}\p{M}\p{N} \n%@&><=]/gu, '');
  }

  // ---- Event handlers ----
  onInput(ev: Event): void {
    const ta = ev.target as HTMLTextAreaElement;
    const rawInput = ta.value;
    const selectionStart = ta.selectionStart ?? rawInput.length;
    const raw = this.sanitizeInteractiveInput(rawInput);
    const caretRaw = this.sanitizeInteractiveInput(
      rawInput.slice(0, selectionStart)
    ).length;
    const inputEvent = ev as InputEvent;

    if (this.isComposing || inputEvent.isComposing) {
      this.value = raw;
      this.onChange(this.value);
      return;
    }

    const wrapped = this.wrap(raw);
    const wrappedLines = wrapped.split('\n');
    const isDeleting = raw.length < this.value.length;

    if (wrappedLines.length > this.maxLines && !isDeleting) {
      // Vượt số dòng tối đa → chặn, revert
      ta.value = this.lastStableValue;
      const pos = Math.min(caretRaw, this.lastStableValue.length);
      ta.setSelectionRange(pos, pos);
      return;
    }

    const newCaret = this.findCaret(raw, wrapped, caretRaw);

    this.value = wrapped;
    this.lastStableValue = wrapped;
    this.onChange(this.value);

    if (ta.value !== wrapped) {
      ta.value = wrapped;
    }
    ta.setSelectionRange(newCaret, newCaret);
  }

  onCompositionStart(): void {
    this.isComposing = true;
  }

  onCompositionEnd(ev: CompositionEvent): void {
    this.isComposing = false;
    this.onInput(ev as unknown as Event);
  }

  /** Trả về vị trí trong `s` sao cho số ký tự không phải \n trước đó = target. */
  private findCaretByNonNl(s: string, target: number): number {
    let count = 0;
    for (let i = 0; i < s.length; i++) {
      if (count === target) return i;
      if (s[i] !== '\n') count++;
    }
    return s.length;
  }

  /**
   * Giữ nguyên caret khi user tự xuống dòng hoặc khi wrap không làm thay đổi text.
   * Chỉ fallback sang map theo số ký tự non-newline khi wrap có chèn newline tự động.
   */
  private findCaret(raw: string, wrapped: string, caretRaw: number): number {
    if (raw === wrapped || raw.slice(0, caretRaw).endsWith('\n')) {
      return Math.min(caretRaw, wrapped.length);
    }

    const nonNlBefore = raw.slice(0, caretRaw).replace(/\n/g, '').length;
    return this.findCaretByNonNl(wrapped, nonNlBefore);
  }

  onKeyDown(ev: KeyboardEvent): void {
    if (this.isComposing || ev.isComposing) {
      return;
    }

    if (
      ev.key.length === 1 &&
      !ev.ctrlKey &&
      !ev.metaKey &&
      !ev.altKey &&
      !/[\p{L}\p{M}\p{N} %@&><=]/u.test(ev.key)
    ) {
      ev.preventDefault();
      return;
    }

    // Chặn Enter khi đã đủ số dòng
    if (ev.key === 'Enter' && this.currentLines >= this.maxLines) {
      ev.preventDefault();
    }
  }

  onPaste(ev: ClipboardEvent): void {
    const ta = this.taRef.nativeElement;
    const pasted = this.sanitizeInteractiveInput(
      ev.clipboardData?.getData('text') ?? ''
    );
    if (!pasted) return;

    ev.preventDefault();
    const start = ta.selectionStart ?? this.value.length;
    const end = ta.selectionEnd ?? this.value.length;
    const candidate = this.value.slice(0, start) + pasted + this.value.slice(end);
    const sanitized = this.format(candidate);

    this.value = sanitized;
    this.lastStableValue = sanitized;
    this.onChange(this.value);

    queueMicrotask(() => {
      ta.value = sanitized;
      const nonNl = (this.value.slice(0, start) + pasted)
        .replace(/\n/g, '').length;
      const pos = this.findCaretByNonNl(sanitized, nonNl);
      ta.setSelectionRange(pos, pos);
    });
  }

  onBlur(): void {
    this.touched = true;

    // Auto convert: bỏ dấu + IN HOA + re-wrap theo rule 4×35
    const normalized = this.format(this.normalizeSpacing(this.toAsciiUpper(this.value)));
    if (normalized !== this.value) {
      this.value = normalized;
      this.taRef.nativeElement.value = normalized;
      this.onChange(this.value);
    }
    this.lastStableValue = this.value;

    this.onTouched();
  }
}
