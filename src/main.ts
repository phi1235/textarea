import { bootstrapApplication } from '@angular/platform-browser';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LimitedTextareaComponent } from './app/limited-textarea/limited-textarea.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, LimitedTextareaComponent],
  template: `
    <main class="page">
      <h1>Textarea Demo</h1>

      <app-limited-textarea
        label="Nội dung"
        placeholder="Nhập tối đa 4 dòng, mỗi dòng 35 ký tự..."
        [(ngModel)]="content">
      </app-limited-textarea>
    </main>
  `,
  styles: [`
    .page {
      max-width: 760px;
      margin: 40px auto;
      padding: 24px;
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
    }
    h1 {
      margin-top: 0;
      font-size: 24px;
    }
    h2 {
      margin-top: 24px;
      font-size: 16px;
    }
    pre {
      min-height: 80px;
      padding: 12px;
      background: #f1f5f9;
      border-radius: 8px;
      white-space: pre-wrap;
    }
  `],
})
class AppComponent {
  content = '';
}

bootstrapApplication(AppComponent).catch((err) => console.error(err));
