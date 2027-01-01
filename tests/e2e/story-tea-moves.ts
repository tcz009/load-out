import {readFileSync} from 'node:fs';
import type {Page} from '@playwright/test';
/** A story with one button left to press (made and checked by tests/story-tea.test.ts), put in the phone before the game opens. */
export const lastButton=()=>readFileSync('tests/e2e/story-last-button.json','utf8');
export const keep=(page:Page,story:string)=>page.addInitScript(v=>{if(!localStorage.getItem('loadout.festival-story.v1'))localStorage.setItem('loadout.festival-story.v1',v);},story);
