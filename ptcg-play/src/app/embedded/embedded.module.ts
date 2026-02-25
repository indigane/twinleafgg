import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';

import { EmbeddedComponent } from './embedded.component';

const routes: Routes = [
  { path: '', component: EmbeddedComponent }
];

@NgModule({
  declarations: [
    EmbeddedComponent
  ],
  imports: [
    CommonModule,
    RouterModule.forChild(routes),
    MatProgressSpinnerModule,
    MatIconModule
  ]
})
export class EmbeddedModule { }
