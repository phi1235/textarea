# LimitedTextareaComponent (Angular)

Textarea component giới hạn theo rule **N dòng × M ký tự/dòng**.
Mặc định: **4 dòng × 35 ký tự/dòng** tương đương tối đa **140 ký tự** không tính ký tự xuống dòng.

Component hỗ trợ:

- `[(ngModel)]`
- `formControl` / Reactive Forms
- Auto word-wrap theo biên từ
- Validate khi vượt số dòng / số ký tự
- Normalize tiếng Việt và ký tự đặc biệt khi `blur`

## Cài đặt

Copy đủ 3 file vào cùng một thư mục trong Angular project:

```txt
limited-textarea.component.ts
limited-textarea.component.html
limited-textarea.component.scss
```

Ví dụ:

```txt
src/app/limited-textarea/
  limited-textarea.component.ts
  limited-textarea.component.html
  limited-textarea.component.scss
```

Component đang dùng `standalone: true`, phù hợp Angular 14+.

## Sử dụng

### Template-driven (`ngModel`)

```ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LimitedTextareaComponent } from './limited-textarea/limited-textarea.component';

@Component({
  selector: 'app-demo',
  standalone: true,
  imports: [FormsModule, LimitedTextareaComponent],
  template: `
    <app-limited-textarea
      label="Nội dung chuyển khoản"
      placeholder="Nhập nội dung..."
      [(ngModel)]="content">
    </app-limited-textarea>

    <pre>{{ content }}</pre>
  `,
})
export class DemoComponent {
  content = '';
}
```

### Reactive Forms

```ts
import { Component } from '@angular/core';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { LimitedTextareaComponent } from './limited-textarea/limited-textarea.component';

@Component({
  selector: 'app-demo',
  standalone: true,
  imports: [ReactiveFormsModule, LimitedTextareaComponent],
  template: `
    <app-limited-textarea
      label="Ghi chú"
      [formControl]="note">
    </app-limited-textarea>
  `,
})
export class DemoComponent {
  note = new FormControl('');
}
```

### Tuỳ chỉnh rule

```html
<app-limited-textarea
  [maxLines]="4"
  [maxCharsPerLine]="35"
  label="HDBank note"
  [(ngModel)]="value">
</app-limited-textarea>
```

## API

| Input             | Type     | Default | Mô tả                               |
| ----------------- | -------- | ------- | ----------------------------------- |
| `maxLines`        | `number` | `4`     | Số dòng tối đa                      |
| `maxCharsPerLine` | `number` | `35`    | Số ký tự tối đa mỗi dòng            |
| `placeholder`     | `string` | `''`    | Placeholder                         |
| `label`           | `string` | `''`    | Label hiển thị phía trên            |
| `inputId`         | `string` | random  | id của `<textarea>` cho `<label>`   |

## Rule hiện tại

### 1. User nhập tay

- Khi user nhập, component tự word-wrap theo **35 ký tự/dòng**.
- Ưu tiên xuống dòng tại **biên từ** whitespace, không cắt giữa từ.
- Nếu một từ dài hơn `maxCharsPerLine`, component buộc phải cắt cứng từ đó để đảm bảo không vượt độ dài dòng.
- Khi user bấm `Enter` hoặc `Shift+Enter`, newline phải được giữ nguyên tại caret; ký tự nhập tiếp theo tiếp tục ở dòng mới, không bị dồn ngược lên dòng trên.
- Trong lúc dùng IME/composition keyboard như VNI trên Safari, component không tự rewrite nội dung giữa chừng; chỉ apply wrap sau khi composition kết thúc để tránh nhảy chữ/caret.
- Khi user nhập/paste, chỉ cho phép chữ, số, space, newline và đúng 6 ký tự special `%`, `@`, `&`, `>`, `<`, `=` để phục vụ rule thay thế khi blur.
- Các ký tự special khác như `(`, `)`, `[`, `]`, `{`, `}`, `.`, `,`, `;`, `:`... sẽ không được giữ lại trong textarea.
- Khi đã đủ `maxLines` dòng, nhập thêm làm phát sinh dòng mới sẽ bị chặn.
- Phím `Enter` bị chặn khi đã đủ `maxLines` dòng.
- Nếu nội dung đang invalid do paste/database, user vẫn **xoá thủ công được** để đưa nội dung về hợp lệ.

### 2. Dữ liệu từ database hoặc copy/paste

- Component tự format lại nội dung theo rule **35 ký tự/dòng**.
- Không tự xoá mất dữ liệu nếu tổng số dòng vượt `maxLines`.
- Nếu sau format vẫn vượt quá `maxLines`, component hiển thị cảnh báo validate để user tự xoá bớt thủ công.
- Khi user xoá bớt, counter cập nhật để biết còn vượt bao nhiêu ký tự / bao nhiêu dòng.

### 3. Counter và validate

Component hiển thị:

```txt
currentLines/maxLines dòng · currentLineLength/maxCharsPerLine ký tự dòng hiện tại · totalChars/maxChars ký tự
```

Với mặc định `4 × 35`:

```txt
x/4 dòng · y/35 ký tự dòng hiện tại · z/140 ký tự
```

Trong đó:

- `totalChars` không tính ký tự xuống dòng `\n`.
- `maxChars = maxLines * maxCharsPerLine`.
- Nếu vượt tổng ký tự, hiển thị số ký tự cần xoá.
- Nếu vượt số dòng, hiển thị số dòng cần xoá bớt.

### 4. Auto-normalize khi blur

Khi user rời khỏi textarea (`blur`), component tự động:

- Bỏ dấu tiếng Việt.
- Chuyển toàn bộ về **IN HOA**.
- Thay ký tự đặc biệt theo rule nghiệp vụ.
- Chỉ gom whitespace dư trong từng dòng, không xoá newline do user bấm `Enter` / `Shift+Enter`.
- Giữ nguyên vị trí xuống dòng do user nhập sau khi `blur` hoặc re-render lại component.
- Re-wrap lại toàn bộ theo rule `maxCharsPerLine`.
- Nếu sau khi normalize vượt quá `maxLines`, component không tự cắt mất dữ liệu mà báo validate.

Ví dụ:

```txt
Nguyễn Văn Đức
```

sau blur:

```txt
NGUYEN VAN DUC
```

## Mapping ký tự đặc biệt

Khi blur, các ký tự sau được thay thế:

| Ký tự | Replace |
| ----- | ------- |
| `%`   | `PCT`   |
| `@`   | `AT`    |
| `&`   | `AND`   |
| `>`   | `MORE`  |
| `<`   | `LESS`  |
| `=`   | `EQUAL` |

Mapping không tự thêm khoảng trắng. Nếu ký tự nằm sát chữ thì kết quả cũng nằm sát chữ.

Ví dụ:

```txt
user@test.com&admin=active
```

sau blur:

```txt
USERATTEST.COMANDADMINEQUALACTIVE
```

## Ký tự được giữ lại sau normalize

Sau khi normalize, component chỉ giữ:

- `A-Z`
- `0-9`
- space
- newline trước bước gom whitespace
- dấu câu cơ bản: `. , - _ / ( ) ' "`

Các ký tự không hợp lệ khác sẽ bị loại bỏ.

## Chạy demo trong repo này

Repo này đã có Angular demo tối giản.

Cài dependencies:

```powershell
npm install
```

Chạy app:

```powershell
npm start
```

Mở trình duyệt:

```txt
http://localhost:4200
```

Đổi port nếu cần:

```powershell
npm start -- --port 4300
```

Build kiểm tra:

```powershell
npm run build
```
