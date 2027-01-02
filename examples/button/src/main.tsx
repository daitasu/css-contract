import { createRoot } from 'react-dom/client'
import { Button } from './Button'
import './tokens.css'

createRoot(document.getElementById('root')!).render(
  <>
    <Button>保存</Button>
    <Button variant="danger" size="sm">
      削除
    </Button>
  </>
)
