import {rankOf} from './translation'
import './attributes.css'

export const traits = ['体能','力量','灵巧','感知','思考','交涉']
export const grades = ['F','E','D','C','B','A','S','SS','SSS']

export function mountAttributes(panel: HTMLElement, world: number, student: number) {
  const key = 'ac.afterclass.attributes.v1.' + world + '.' + student
  const form = document.createElement('form')
  form.className = 'attributeConsole'
  form.innerHTML = `<small>数值控制台　/　非负整数，每 100 点升一档</small>
    <div class="gradeScale">${grades.map((grade,i)=>`<span data-grade="${grade}">${grade}<small>${100*i}</small></span>`).join('')}</div>
    ${traits.map((name,index)=>`<label data-stat="${index}"><span class="traitChip">${name}</span><span class="traitTrack"><span></span></span>
      <b></b><input aria-label="${name}" type="number" min="0" max="${Number.MAX_SAFE_INTEGER}" required value="400"></label>`).join('')}
    <button class="primary" type="submit">保存属性</button>
    <small role="status"></small>`
  panel.append(form)
  const inputs = Array.from(form.querySelectorAll('input'))
  const status = form.querySelector<HTMLElement>('[role=status]')!
  const hint = '仅保存在本机，按世界线和学生区分'
  status.textContent = hint
  try {
    const raw = localStorage.getItem(key)
    if (raw !== null) {
      const values = JSON.parse(raw)
      if (!Array.isArray(values) || values.length !== traits.length ||
          !values.every(v=>Number.isSafeInteger(v) && v>=0)) throw Error()
      inputs.forEach((input,i)=>input.value=String(values[i]))
    }
  } catch {
    status.textContent = '读取失败，当前显示默认值'
  }
  for (const input of inputs) {
    const row = input.closest('label')!
    const update = () => {
      const n = input.valueAsNumber
      const rank = input.validity.valid ? rankOf(n) : -1
      row.querySelector('b')!.textContent = grades[rank] ?? '—'
      row.classList.toggle('highRank',rank>=6)
      row.querySelector<HTMLElement>('.traitTrack span')!.style.width = (rank<0 ? 0 : Math.min(100,n/9))+'%'
    }
    update()
    input.oninput = () => {
      update()
      status.textContent = form.matches(':invalid') ? '请输入有效的非负整数' : '修改尚未保存'
    }
  }
  form.onsubmit = event => {
    event.preventDefault()
    try {
      localStorage.setItem(key, JSON.stringify(inputs.map(input=>input.valueAsNumber)))
      status.textContent = '已保存到本机'
    } catch {
      status.textContent = '保存失败，请检查浏览器存储权限'
    }
  }
}
