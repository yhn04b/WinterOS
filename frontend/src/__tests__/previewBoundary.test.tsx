import {render,screen,fireEvent} from '@testing-library/react'
import {it,expect,vi} from 'vitest'
import {PreviewBoundary} from '../pages/PapersPage'
it('keeps the library mounted when the reader fails',()=>{
  const close=vi.fn()
  function Broken():never {throw Error('chunk unavailable')}
  const log=vi.spyOn(console,'error').mockImplementation(()=>{})
  render(<><p>文献列表</p><PreviewBoundary onClose={close}><Broken/></PreviewBoundary></>)
  expect(screen.getByText('文献列表')).toBeInTheDocument()
  fireEvent.click(screen.getByText('关闭提示'))
  const confirm=vi.spyOn(window,"confirm").mockReturnValue(false)
  fireEvent.click(screen.getByText("刷新页面重试"))
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("未保存"))
  expect(screen.getByRole("alert")).toBeInTheDocument()
  confirm.mockRestore()
  expect(close).toHaveBeenCalledOnce()
  log.mockRestore()
})
