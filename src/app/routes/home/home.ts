import { Component } from '@angular/core';

@Component({
  selector: 'app-home',
  template: '<h1>Silver2</h1>',
  styles: `
    :host {
      display: block;
    }

    h1 {
      margin: 0;
    }
  `,
})
export class Home {}
