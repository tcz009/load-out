import type * as T from 'three';
import {JobLook} from '../render/day-look/job-look';
/** The tickets in the hall have the same light as the Lamp Focus job there: working lights on, no daylight. */
export const hallLook=(scene:T.Scene,renderer:T.WebGLRenderer)=>new JobLook(scene,renderer,'hall','night',{from:[5,14,6]});
