const fs=require("fs")
const file="src/components/ui/FrostedWordmark.tsx"
let s=fs.readFileSync(file,"utf8")
s=s.replace(/const letters =[\s\S]*?const FrostedWordmark/, `// Tile coordinates are in units of one square. The a uses shorter
// horizontal strokes to leave both openings clear at phone sizes.
const gap = .65
const tiles: {x:number;y:number;h:number;shape:string}[]=[]
let columns=0
function letter(rows:string[]){
 rows.forEach((row,y)=>[...row].forEach((shape,x)=>{
 if(shape!==".") tiles.push({x:columns+x,y:y+1.42,h:1,shape})
 }))
 columns+=rows[0].length+gap
}
letter(["L-R","|.|","|.|","|.|"])
tiles.push({x:columns,y:0,h:1,shape:"o"})
letter(["|","|","|","|"])
letter(["----","..-.",".-..","----"])
const a=columns
letter(["..R","..|","|.|","B--"])
for(const x of [a,a+1]){
 tiles.push({x,y:1.42,h:.7,shape:"-"},{x,y:2.72,h:.7,shape:x===a?"L":"-"})
}
letter(["L-R-R","|.|.|","|.|.|","|.|.|"])
columns-=gap
const height=5.42
// Use the same rounded outlines for the blur mask and the reflective rims.
function outline(shape:string){
 const r=.15
 const [tl,tr,br,bl]=shape==="o"?[.46,.46,.46,.46]:[shape==="L"?.72:r,shape==="R"?.72:r,r,shape==="B"?.72:r]
 return \`M\${tl} 0 H\${1-tr} Q1 0 1 \${tr} V\${1-br} Q1 1 \${1-br} 1 H\${bl} Q0 1 0 \${1-bl} V\${tl} Q0 0 \${tl} 0Z\`
}
const FrostedWordmark`)
s=s.replace('columns + "/7"', 'columns + "/" + height').replace('${columns} 7','${columns} ${height}')
s=s.replace(/\{tiles.map[\s\S]*?<\/clipPath>/,`{tiles.map(({x,y,h,shape})=>(
<path key={x+"-"+y} d={outline(shape)} transform={\`translate(\${(x+.025)/columns} \${(y+.025)/height}) scale(\${.95/columns} \${(h-.05)/height})\`}/>
))}
</clipPath>`)
s=s.replace(/<g id="glass-tile">[\s\S]*?<\/svg>/,`</defs>
{tiles.map(({x,y,h,shape})=>(
<path key={x+"-"+y} d={outline(shape)} transform={\`translate(\${x+.045} \${y+.045}) scale(.91 \${h-.09})\`} fill="url(#glass-face)" stroke="url(#glass-rim)" strokeWidth=".045"/>
))}
</svg>`)
fs.writeFileSync(file,s)
