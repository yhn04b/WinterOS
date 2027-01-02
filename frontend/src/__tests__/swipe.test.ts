import {it,expect} from 'vitest'
import {pageSwipe} from '../components/PdfPreviewModal'
const point=(clientX:number,clientY:number,identifier=1)=>({clientX,clientY,identifier} as Touch)
it('requires a horizontal single-finger swipe',()=>{
  const start=point(100,100)
  expect(pageSwipe(start,point(0,105))).toBe(1)
  expect(pageSwipe(start,point(205,95))).toBe(-1)
  expect(pageSwipe(start,point(0,180))).toBe(0)
  expect(pageSwipe(start,point(0,100,2))).toBe(0)
})
