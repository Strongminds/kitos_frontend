import { Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { SlideToggleComponent } from '../../slide-toggle/slide-toggle.component';

@Component({
  selector: 'app-usage-proxy-checkbox',
  templateUrl: './usage-proxy-checkbox.component.html',
  styleUrls: ['./usage-proxy-checkbox.component.scss'],
  imports: [SlideToggleComponent],
})
export class UsageProxyCheckboxComponent {
  @ViewChild('switch') private usageSwitch!: SlideToggleComponent;
  @Input() checked: boolean = false;
  @Input() disabled: boolean = false;

  @Output() attemptChange = new EventEmitter<boolean>();

  public onClick(value: boolean | undefined): void {
    this.usageSwitch.updateValue(this.checked);
    if (!this.disabled && value !== undefined && value !== this.checked) {
      this.attemptChange.emit(value);
    }
  }

  public preventDefault(event: Event) {
    event.preventDefault();
    event.stopPropagation();
  }
}
