import {render,screen,fireEvent} from '@testing-library/react'
import {it,expect,vi} from 'vitest'
import {PreviewBoundary} from '../pages/PapersPage'
it('keeps the library mounted when the reader fails',()=>{
  const close=vi.fn()
  function Broken():never {throw Error('chunk unavailable')}
  const log=vi.spyOn(console,'error').mockImplementation(()=>{})
  render(<><p>文献列表</p><PreviewBoundary onClose={close}><Broken/></PreviewBoundary></>)
  expect(screen.getByText('文献列表')).toBeInTheDocument()
  fireEvent.click(screen.getByText('关闭后重新打开重试'))
  expect(close).toHaveBeenCalledOnce()
  log.mockRestore()
})
