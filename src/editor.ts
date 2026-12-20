import {createLevel, defaultLevel, defaultWord, type Level} from './game'

const key='towers.word.v1'
export function loadLevel(){
    try{return createLevel(localStorage.getItem(key)??defaultWord)}
    catch{return defaultLevel}
}

export function setupEditor(colors:Record<string,number>, current:()=>Level, play:(level:Level)=>void){
    const dialog=document.querySelector<HTMLDialogElement>('#editor')!
    const word=document.querySelector<HTMLTextAreaElement>('#word')!
    const preview=document.querySelector<HTMLElement>('#preview')!
    const status=document.querySelector<HTMLElement>('#status')!
    const start=document.querySelector<HTMLButtonElement>('#play')!
    let draft:Level|undefined
    function update(){
        draft=undefined
        preview.replaceChildren()
        try{
            draft=createLevel(word.value)
            const {initial,scramble}=draft
            status.textContent='Начальная позиция · ходов в слове — '+scramble.length
            for(const {id,height,crossings} of initial){
                const column=document.createElement('div')
                const bar=document.createElement('b')
                bar.style.height=(26+height*9)+'px'
                bar.style.backgroundColor='#'+colors[id].toString(16)
                bar.textContent=id+' '+height
                column.append(bar, crossings>0?'+'+crossings:String(crossings))
                preview.append(column)
            }
        }catch(e){
            status.textContent=e instanceof Error?e.message:'Проверьте запись слова.'
        }
        status.classList.toggle('error',!draft)
        start.disabled=!draft
    }
    document.querySelector<HTMLButtonElement>('#open')!.onclick=()=>{
        word.value=current().input
        update()
        dialog.showModal()
        word.select()
    }
    word.oninput=update
    document.querySelector<HTMLButtonElement>('#example')!.onclick=()=>{
        word.value=defaultWord
        update()
        word.focus()
    }
    document.querySelector<HTMLButtonElement>('#close')!.onclick=()=>dialog.close()
    start.onclick=()=>{
        if(!draft)return
        try{localStorage.setItem(key,draft.input)}catch{/* Storage may be unavailable. */}
        play(draft)
        dialog.close()
    }
}
