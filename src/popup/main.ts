/**
 * Entry point for Seryon Popup Angular Application
 * Inicialização da aplicação Angular standalone com Material Design
 */

import { bootstrapApplication } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [
    provideAnimations(),
  ]
}).catch(err => console.error(err));
