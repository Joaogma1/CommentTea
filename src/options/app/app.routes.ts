/**
 * Application Routes - Seryon Options Page
 * Configuração de rotas da aplicação
 */

import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/shell/shell-layout.component').then(m => m.ShellLayoutComponent),
    children: [
      {
        path: '',
        redirectTo: 'settings',
        pathMatch: 'full'
      },
      {
        path: 'home',
        loadComponent: () => import('./pages/home/home-page.component').then(m => m.HomePageComponent)
      },
      {
        path: 'timeline',
        loadComponent: () => import('./pages/timeline/timeline-page.component').then(m => m.TimelinePageComponent)
      },
      {
        path: 'analytics',
        loadComponent: () => import('./pages/analytics/analytics-page.component').then(m => m.AnalyticsPageComponent)
      },
      {
        path: 'settings',
        loadComponent: () => import('./pages/settings/settings-layout.component').then(m => m.SettingsLayoutComponent),
        children: [
          {
            path: '',
            redirectTo: 'extraction',
            pathMatch: 'full'
          },
          {
            path: 'general',
            loadComponent: () => import('./pages/settings/tabs/general-tab.component').then(m => m.GeneralTabComponent)
          },
          {
            path: 'extraction',
            loadComponent: () => import('./pages/settings/tabs/extraction-tab.component').then(m => m.ExtractionTabComponent)
          },
          {
            path: 'appearance',
            loadComponent: () => import('./pages/settings/tabs/appearance-tab.component').then(m => m.AppearanceTabComponent)
          },
          {
            path: 'ai',
            loadComponent: () => import('./pages/settings/tabs/ai-tab.component').then(m => m.AiTabComponent)
          },
          {
            path: 'about',
            loadComponent: () => import('./pages/settings/tabs/about-tab.component').then(m => m.AboutTabComponent)
          }
        ]
      }
    ]
  }
];

