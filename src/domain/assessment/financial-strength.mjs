// C4 v2. Source amounts are INR crore. Return null for incomplete evidence.
// banks keep the separate asset-quality and funding assessment.
export function financialStrength(x) {
 const {debt0,debt,cash,equity,ebit,interest,cfo0,cfo,fcf,reportedCoverage}=x
 if(x.bank||![debt0,debt,equity,cfo0,cfo,fcf].every(Number.isFinite)||
    debt0<0||debt<0||equity<=0||fcf>cfo)return null
 const bounded=cash==null&&debt/equity<=.5
 if(!bounded&&(!Number.isFinite(cash)||cash<0))return null
 const leverage=(debt-(bounded?0:cash))/equity
 const noExpense=interest===0&&Number.isFinite(ebit)&&ebit>0
 const cover=Number.isFinite(reportedCoverage)?reportedCoverage:
  Number.isFinite(interest)&&interest>0&&Number.isFinite(ebit)?ebit/interest:null
 if(cover===null&&!noExpense)return null
 const growth=(a,b)=>b>0?100*(a-b)/b:null
 const debtGrowth=growth(debt,debt0),cashGrowth=growth(cfo,cfo0)
 // When percentage growth is undefined, reward a recovery to positive cash
 // flow with partial credit. A negative operating cash flow never earns points.
 const pts=[
  debt<=debt0?.5:debt0===0||debt*100>=115*debt0?0:.25,
  leverage<=.5?.5:leverage<=1?.25:0,
  noExpense||cover>=8?.5:cover>=3?.25:0,
  cfo<=0?0:cfo0<=0?.25:cfo*10>=cfo0*11?.5:cfo>=cfo0?.25:0,
  fcf>0?.5:fcf===0?.25:0
 ]
 const review=[]
 if(!noExpense&&cover<3)review.push('Coverage below 3×')
 if(leverage>1.5)review.push('Net debt/equity above 1.5×')
 if(cfo0<0&&cfo<0)review.push('Two negative operating cash flows')
 if(debt>debt0&&Number.isFinite(x.priorMargin)&&Number.isFinite(x.margin)&&x.margin<x.priorMargin)
  review.push('Borrowings rose while operating margin fell')
 return {pts,total:pts.reduce((a,b)=>a+b,0),debtGrowth,cashGrowth,leverage,bounded,cover,noExpense,review}
}

export function compareStrength(x){
 const a=x.baseline
 if(!Array.isArray(a)||a.length!==8||!a.every(n=>Number.isFinite(n)&&n>=0&&n<=5))return null
 const weighted=a.map((v,i)=>v*(i%2?2:3))
 const first=weighted.slice(0,6).reduce((s,v)=>s+v,0)
 const old=(weighted[6]+weighted[7])/10,oldFour=(first+10*old)/10
 const result=financialStrength(x)
 const current=result?.total??old
 return {old,oldFour,result,current,four:(first+10*current)/10}
}
