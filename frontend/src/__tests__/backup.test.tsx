import {render,screen,fireEvent} from '@testing-library/react'
import {it,expect,vi} from 'vitest'
import {Backup} from '../components/Backup'

it('invalidates validation when the archive changes',async()=>{
  const request=vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify({sha256:'digest',node_count:1,task_count:2,pdf_count:3})))
  render(<Backup/>)
  const choose=(name:string)=>fireEvent.change(screen.getByLabelText('选择完整备份'),{target:{files:[new File([],name)]}})
  choose('a.zip')
  fireEvent.click(screen.getByText('校验备份'))
  await screen.findByText('覆盖恢复全部数据')
  choose('b.zip')
  expect(screen.queryByText('覆盖恢复全部数据')).toBeNull()
  request.mockRestore()
})
