"""Local progress checks for unreal-vfx. No Unreal calls, subprocesses or network access."""
import argparse
from contextlib import contextmanager
import hashlib
import json
import math
from pathlib import Path
import re
import sys
import uuid

class Stop(RuntimeError):
    pass

def need(ok, message):
    if not ok:
        raise Stop(message)

def word(value, label):
    need(isinstance(value, str) and value.strip().casefold() not in {
        "", "ok", "yes", "true", "pass", "n/a", "todo", "done", "已完成", "已检查", "通过", "待填", "..."
    } and not re.fullmatch(r"[【<].*[】>]", value.strip()), "缺少实际内容 " + label)
    need(not re.search(r"(?:本次交付对象的唯一标识|/NS_Example\b|实际时间来源|本次目标$|^示例$|^首条指令的真实来源$|^主动作可观察的成功条件$|^实际工程和可写范围$|^实际输入$|^实际分量$|^制作用途$|在这里填)",value),"请替换示例内容 "+label)
    return value.strip()

def dump(x):
    return json.dumps(x, ensure_ascii=False, sort_keys=True, allow_nan=False, separators=(",", ":"))

def digest(x):
    return hashlib.sha256(dump(x).encode("utf8")).hexdigest()

def obj(x, label):
    need(isinstance(x, dict) and bool(x), label+" 缺失或为空")
    return x

def read_file(p):
    need(0 < p.stat().st_size <= 32*1024*1024, "记录须为非空的本地 JSON，最大 32 MiB")
    return obj(json.loads(p.read_text("utf-8-sig")), p.name)

def folder(path):
    root = Path(path).resolve(strict=True)
    need(root.is_dir(), "工序目录不存在")
    package = Path(__file__).resolve().parents[1]
    need(package != root and package not in root.parents, "工序目录不得放在 Skill 内")
    need(not any(x.casefold() == "content" for x in root.parts), "工序目录不得放在 Content 内")
    return root

def data_path(root, name):
    name = word(name, "文件名")
    p = root / name
    need(not Path(name).is_absolute() and not Path(name).drive and ".." not in Path(name).parts,
         "证据须在本次工序目录中")
    need(p.resolve() == p and root in p.parents and p.is_file() and not p.name.startswith(".gate-"),
         "证据缺失或路径不属于本次工序目录 "+name)
    return p

def fingerprint(p):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for block in iter(lambda: f.read(1024*1024), b""):
            h.update(block)
    return h.hexdigest()

def load(root):
    state = {"phase":"start","seq":0,"previous":""}
    for i,p in enumerate(sorted(root.glob(".gate-*.json")),1):
        need(p.name == ".gate-%05d.json" % i and p.resolve() == p, "工序记录顺序异常")
        row = read_file(p)
        chk = row.pop("checksum", None)
        need(row.get("seq") == i and row.get("previous") == state["previous"] and digest(row)==chk,
             "工序记录不完整或已改动")
        for name,sha in row.get("proofs",{}).items():
            need(fingerprint(data_path(root,name)) == sha, "已采用的证据被替换 "+name)
        state = dict(row, previous=chk)
    if state["seq"]:
        need(state["plan"]["hashes"]==rule_hashes(state["plan"]),"制作期间规范或检查工具变化，停止使用旧许可")
    return state

def commit(root, state, event, phase, proofs=None, **fields):
    seq = state["seq"] + 1
    row = dict(seq=seq, previous=state["previous"], plan=state["plan"], task=state.get("task"),
               phase=phase, event=event, proofs=proofs or {}, batch=state.get('batch'))
    row.update(fields)
    chk = digest(row)
    path = root / (".gate-%05d.json" % seq)
    need(path.resolve()==path, "记录路径异常")
    with path.open("x",encoding="utf8",newline="\n") as fp:
        fp.write(dump(dict(row,checksum=chk))+"\n")
    return dict(phase=phase, task=row.get("task"), seq=seq, target=row["plan"]["target"], batch=row.get("batch"))

def match(state, target):
    need(state.get("plan",{}).get("target") == word(target, "target"), "目标不符或没有开始记录")

def require(run, phase, target):
    state = load(folder(run))
    match(state,target)
    need(state["phase"] == phase, "需要 "+phase+"，当前为 "+state["phase"])
    return state

def claim(run, phase, target):
    need(phase in ("main","details","local","repair"), "未知写入阶段")
    root = folder(run)
    state = require(root,phase,target)
    if phase=="details":
        need(state["plan"].get("extras"),"主层未确认辅助需求，禁止增加辅助层")
    task = state["task"] if phase == "repair" else phase
    return commit(root,state,"claim:"+phase,"review",task=task,batch=uuid.uuid4().hex)

@contextmanager
def writing(run, phase, target):
    """Wrap one actual write batch. Acquire before its first side effect."""
    permit=claim(run,phase,target)
    try:
        yield permit["batch"]
    except BaseException as exc:
        root = folder(run)
        state = load(root)
        if state["phase"] == "review":
            commit(root,state,"exception:"+type(exc).__name__,"blocked")
        raise

def unique_names(x, label):
    need(isinstance(x,list),label+" 应为列表")
    names = [word(n,label) for n in x]
    need(len(names)==len(set(names)),label+" 有重复项")
    return names

CATALOG = {
    "element-light": "光与能量",
    "element-fire": "火焰与余烬",
    "element-water": "水与液体",
    "element-electric": "电弧与放电",
    "element-ice": "冰与晶体",
    "element-air": "风、烟与雾",
    "element-solid": "岩土与实体碎块",
    "element-shape": "图形与其他明确形态",
    "fx-healing-zone": "范围、法阵与治疗",
    "fx-charge": "聚合与蓄力",
    "fx-flight": "飞行与路径位移",
    "fx-trail": "拖尾与弧带",
    "fx-beam": "持续连接与光束",
    "fx-orbit": "环绕与旋转",
    "fx-portal": "开口、驻留与闭合",
    "fx-impact": "命中、闪光与爆发",
    "fx-wave": "波前、涟漪与推进",
    "fx-loop": "持续与循环",
    "fx-breakup": "破碎与离体",
    "fx-dissolve": "渐隐、侵蚀与显露",
    "fx-form": "定形、局部变化与静态校正",
}

def select_specialties(raw, motion):
    chosen = obj(raw, "元素与动作专项 specialties")
    for name, signal in chosen.items():
        need(name in CATALOG, "未知专项 " + name + "，用 catalog 查表")
        word(signal, name + " 可观察的识别依据")
    for prefix in ("element-", "fx-"):
        need(any(name.startswith(prefix) for name in chosen), "缺少一类专项 " + prefix)
    for kind, name in (("loop", "fx-loop"), ("detach", "fx-breakup")):
        need((kind in motion) == (name in chosen), "动作类型与专项必须同时声明 " + kind + " / " + name)
    return {k:v.strip() for k,v in chosen.items()}

def check_specialties(plan, event):
    rows = obj(event.get("specialties"), "本次画面的逐项观察 specialties")
    expected, actual = set(plan["specialties"]), set(rows)
    need(actual == expected, "专项与开工清单不符，缺少 " + str(sorted(expected-actual)) +
         "，未登记 " + str(sorted(actual-expected)))
    seen = set()
    for key, item in rows.items():
        row = obj(item, key + " 实际核对")
        for field in ("control", "at", "result"):
            word(row.get(field), key + " " + field)
        view = word(row.get("view"), key + " 预览文件")
        need(view in event["views"], key + " 引用了本阶段 views 之外的画面")
        finding = row["result"].strip()
        need(finding != plan["specialties"][key], key + " 不得照抄开工依据作为验收")
        need(finding not in seen, key + " 缺少独立的画面判断")
        seen.add(finding)

def check_shot_bindings(proof, expected):
    if not expected:
        return
    bindings = obj(proof.get("shot_bindings"), "镜头系统的重开绑定回读 shot_bindings")
    need(set(bindings) == set(expected), "重开绑定必须覆盖本次所有系统")
    used = set()
    for system in expected:
        rows = bindings[system]
        need(isinstance(rows, list) and rows, system + " 没有实际组件记录")
        for raw in rows:
            row = obj(raw, system + " 组件记录")
            actor = word(row.get("actor"), system + " 实际序列及父绑定 ID")
            child = word(row.get("component"), system + " 实际组件绑定 ID")
            need(actor != child and (actor,child) not in used, "父子绑定混用或重复登记")
            used.add((actor, child))
            need(type(row.get("auto_activate")) is bool, system + " 缺少最终组件的实际 auto_activate")
            word(row.get("activation"), system + " 实际激活来源和生命周期区间")
            need(row.get("single_start") is True, system + " 未核实排除重复启动")

def check_loop(event, proof, evidence):
    loop = obj(proof.get("loop_test"), "循环实测 loop_test")
    for tag in ("wrap", "seek", "stop", "restart"):
        row = obj(loop.get(tag), "循环验证 " + tag)
        word(row.get("at"), tag + " 实际时刻或操作顺序")
        word(row.get("result"), tag + " 观察结果")
        view = word(row.get("view"), tag + " 本次原始预览")
        need(view in event["views"] and view in evidence, tag + " 必须引用本阶段预览")
    need(len({loop[k]["result"].strip() for k in ("wrap","seek","stop","restart")}) == 4,
         "跨界、切入、停发和重触发须分开观察")

def check_shot_cues(plan, event, proof, evidence):
    first, last = plan["shot"]["range"]
    for key, row in event["specialties"].items():
        marks = row.get("frames")
        need(isinstance(marks, list) and marks and
             all(type(i) is int and first <= i <= last for i in marks),
             key + " 必须列出原交付区间内的实际复核帧 frames")
        need(marks == sorted(set(marks)), key + " 复核帧必须按原时间递增且不重复")
        need(evidence.get(row["view"].strip()) == proof["decoded"]["sha256"],
             key + " 整镜复核必须指向本次逐帧解码的成片")

def required_docs(plan):
    docs={"SKILL","workflow-gate","design","assets","ue-compatibility"}
    docs.update({"core/rhythm","core/layers","core/workflow","workflow/build","workflow/accept"})
    mode=plan["approach"]
    kinds=set(plan.get("sources",[mode]))
    if mode in ("reference","sketch","mixed") or plan["scope"]!="new":docs.add("reference-match")
    if "sketch" in kinds:docs.add("art/sketch")
    if "standard" in kinds:docs.add("effect-recipes")
    if plan.get("adaptation"):docs.update(("workflow/adapt","scene"))
    if ("surface" in plan["motion"] or plan.get("noise") or
            set(plan["specialties"]) & {"element-fire","element-water","element-air"}):
        docs.add("tech/noise")
    if plan["deliver"]=="shot" or plan["scope"]!="new":docs.add("shot-review")
    if plan["systems"]:docs.add("niagara")
    if "curve" in plan["motion"]:docs.add("motion-curves")
    if "surface" in plan["motion"]:docs.update(("uv-motion","material-motion","single-particle"))
    if "detach" in plan["motion"]:docs.update(("material-motion","niagara"))
    if set(plan["motion"]) & {"anchor","loop"}:docs.add("niagara")
    if plan["material"]=="guiyue":docs.add("guiyue")
    docs.update(select_specialties(plan.get("specialties"), plan["motion"]))
    return docs

def study_index(selected):
    """Expose examples at planning time. No stage change or extra approval."""
    refs=Path(__file__).resolve().parents[1]/"references"
    study={}
    for key in sorted(selected):
        need(key in CATALOG,"未知专项 "+key)
        src=refs/(key+".md")
        need(src.is_file() and src.resolve()==src,"缺少专项 "+key)
        text=src.read_text("utf-8-sig")
        title=re.search(r"(?m)^## (.+)$",text)
        links=re.findall(r"\]\(((?:effect-recipes|shipped-effect-anatomy|trail-effect-anatomy|assets|motion-curves|uv-motion|material-motion)\.md#[a-z0-9\u4e00-\u9fff-]+)\)",text)
        study[key]={"section":title.group(1) if title else CATALOG[key],
                    "read_at":["references/"+x for x in dict.fromkeys(links)]}
    return study

def rule_hashes(plan):
    base=Path(__file__).resolve().parents[1]
    docs=required_docs(plan)
    read=set(plan["read"])
    need(docs <= read,"缺少完整规范的阅读确认 "+", ".join(sorted(docs-read)))
    paths={}
    for title in sorted(read):
        need(re.fullmatch(r"[A-Za-z-]+(?:/[A-Za-z-]+)*",title),"规范名使用相对文档名，不带扩展名")
        path=base/"SKILL.md" if title=="SKILL" else base/"references"/(title+".md")
        need(path.is_file() and path.resolve()==path and path.stat().st_size>0,"缺少规范 "+title)
        paths[title]=fingerprint(path)
    paths["workflow_gate.py"]=fingerprint(Path(__file__).resolve())
    if plan["deliver"]=="shot":paths["inspect_shot.py"]=fingerprint(base/"scripts"/"inspect_shot.py")
    return paths

def plan_for(e, preview=False):
    invocation=obj(e.get("invocation"),"首条指令核对")
    need(invocation.get("skill")=="$unreal-vfx" and invocation.get("first_message") is True and
         invocation.get("strict") is True, "首条指令必须点名 $unreal-vfx 并要求严格遵循工序和技术规范")
    need(e.get("read_only",False) is False and e.get("scope") not in {"analysis","audit","plan","read-only"},
         "只读任务不得开工、登记记录或申请写入")
    p={k: word(e.get(k),k) for k in ("target","scope","deliver","goal","keep","criterion")}
    need(p["scope"] in ("new","revise","local"),"scope 只能是 new、revise 或 local")
    need(p["deliver"] in ("asset","shot"),"deliver 只能是 asset 或 shot")
    p["invocation"]={k:invocation[k] for k in ("skill","first_message","strict")}
    p["invocation"]["source"]=word(invocation.get("source"),"首条指令的真实来源")
    p["motion"]=unique_names(e.get("motion"),"motion")
    need(p["motion"] and set(p["motion"]) <= {"curve","loop","anchor","detach","surface","static","other"},
         "须按实际动作指定检查类型")
    need("static" not in p["motion"] or len(p["motion"])==1,"static 仅限静态项")
    p["primary"]=unique_names(e.get("primary"),"primary")
    need(p["primary"],"须指定主层允许写入的具体对象")
    if p["scope"]=="local":
        need(len(p["primary"])==1,"local 限单项")
    p["systems"]=unique_names(e.get("systems"),"systems")
    if not p["systems"]:
        p["no_ns"]=word(e.get("no_ns"),"无 Niagara 的原因")
        need(not re.search(r"(?:^|[/.: ])NS_",p["target"],re.I),"目标是 NS，须列出 Niagara 系统")
    for field in ("approach","basis","asset_plan","material"):
        p[field]=word(e.get(field),field)
    styles={"reference","standard","creative","sketch","named"}
    need(p["approach"] in styles|{"mixed"},"缺少制作模式")
    if p["approach"]=="mixed":
        src=unique_names(e.get("sources"),"混合来源 sources")
        need(len(src)>=2 and set(src)<=styles-{"named"},"mixed 必须逐项列出至少两种实际依据，禁止仅名称")
        p["sources"]=src
    else:
        need("sources" not in e,"多种依据必须走 mixed 并按部分区分")
    if p["approach"]=="named":
        need(p["scope"]=="new","只有新作仅给名称时才可用 named")
    if "adaptation" in e:
        p["adaptation"]=word(e["adaptation"],"用户明确要求的适配范围")
    if "noise" in e:
        need(type(e["noise"]) is bool,"noise 必须是布尔值")
        p["noise"]=e["noise"]
    need(p["material"] in ("guiyue","existing","none"),"须声明材质选择")
    if p["deliver"]=="shot":p["shot"]=target_shot(e)
    p["specialties"]=select_specialties(e.get("specialties"), p["motion"])
    if preview:
        return {"required":sorted(required_docs(p)), "specialties":p["specialties"],
                "studies":study_index(p["specialties"]),
                "scope":p["scope"],"approach":p["approach"],"deliver":p["deliver"],
                "sequence":["start","local","finish"] if p["scope"]=="local" else
                           ["start","main","details if justified","finish"],
                "write_permit":False}
    p["read"]=unique_names(e.get("read"),"read")
    p["hashes"]=rule_hashes(p)
    return p

def inspect_niagara(row, warnings=""):
    c=obj(row.get("compile"),"编译状态")
    issues=obj(row.get("issues",row.get("stackIssues")),"堆栈问题")
    need(c.get("aggregateStatus") in ("UpToDate","UpToDateWithWarnings") and
         all(c.get(k) is False for k in ("bIsCompiling","bIsStale","bHasErrors")), "编译未完成、状态过期、出错或证据不足")
    need(type(issues.get("numErrors")) is int and issues["numErrors"]==0, "Niagara 堆栈有错误或缺少错误数")
    need(not any("error" in str(i.get("severity","")).casefold() for i in issues.get("issues",[]) if isinstance(i,dict)),
         "堆栈明细中仍有错误")
    need(type(issues.get("numWarnings")) is int and issues["numWarnings"]>=0, "缺少堆栈警告数")
    if issues["numWarnings"] or any("warning" in str(i.get("severity","")).casefold() for i in issues.get("issues",[]) if isinstance(i,dict)) or c.get("bHasWarnings") or c["aggregateStatus"]=="UpToDateWithWarnings":
        word(warnings,"警告的内容、影响和处理")

def verify_systems(raw, expected, e):
    systems=raw.get("systems")
    if systems is None and "asset" in raw and "compile" in raw:
        systems={raw["asset"]:raw}
    systems={} if systems is None else systems
    need(isinstance(systems,dict),"systems 回读须按资产路径列出")
    need(set(expected)==set(systems),"存在未规划的 NS 或缺少目标系统回读")
    for name,row in systems.items():
        item=obj(row,"Niagara 结果")
        need(item.get("asset",name)==name,"NS 记录与资产路径不一致")
        inspect_niagara(item,e.get("warnings",""))
    need(not raw.get("problems") and not raw.get("curveProblems"),"回读报告含未解决的问题")
    return list(systems)

def number(v):
    return type(v) in (int,float) and math.isfinite(v)

def check_motion(plan,e):
    tests=obj(e.get("checks"),"实际动作核对")
    for kind in plan["motion"]:
        if kind!="curve":
            word(tests.get(kind),kind+" 观察结果")
            if kind=="detach":
                word(e.get("origin_source"),"脱离位置的来源、取样时刻和坐标变换")
            continue
        c=obj(tests.get("curve"),"代表性曲线")
        for field in ("control","axis","time_source","interpolation","finding"):
            word(c.get(field),"曲线 "+field)
        interval=c.get("span")
        need(isinstance(interval,list) and len(interval)==2 and all(map(number,interval)) and
             interval[0]<interval[1],"span 必须是相邻两键的输入区间")
        a,b=interval
        samples=c.get("inside")
        need(isinstance(samples,list) and len(samples)>=2,"至少读取两个未打键时刻，不要只看中点")
        last=a
        for pair in samples:
            need(isinstance(pair,list) and len(pair)==2 and all(map(number,pair)) and last<pair[0]<b,
                 "inside 须按时间递增，严格在两键之间，每项为 [时间,该轴数值]")
            last=pair[0]


def pair(values, label, positive=True):
    need(isinstance(values,list) and len(values)==2 and
         all(type(v) is int and (v>0 or not positive) for v in values),label+" 必须为一对有效整数")
    return values

def target_shot(entry):
    shot=obj(entry.get("shot"),"整镜交付规格 shot")
    word(shot.get("camera"),"交付相机或切镜轨")
    pair(shot.get("size"),"size")
    pair(shot.get("fps"),"fps")
    a,b=pair(shot.get("range"),"range",False)
    need(a<=b,"实际首帧不得晚于尾帧")
    return shot

def full_playback(plan,proof,movies):
    shot=plan["shot"]
    need(proof.get("camera")==shot["camera"],"回放相机或切镜轨与计划不一致")
    report=obj(proof.get("decoded"),"成片逐帧解码回读 decoded")
    need(report.get("sha256") in movies,"解码结果与实际提交的视频不一致")
    need(pair(report.get("size"),"解码尺寸")==shot["size"],"成片分辨率不符")
    n,d=shot["fps"]
    rn,rd=pair(report.get("fps"),"解码帧率")
    need(rn*d==rd*n,"成片帧率与委托不符")
    u,v=pair(report.get("time_base"),"时间基准")
    pts=report.get("pts")
    first,last=shot["range"]
    need(isinstance(pts,list) and len(pts)==last-first+1 and all(type(t) is int for t in pts),
         "实际解码帧数与原定区间不符")
    for i,t in enumerate(pts):
        # A timestamp may be rounded to the adjoining stream tick, never a whole frame.
        if i:
            need(t>pts[i-1],"解码时间戳重复或倒退")
        error=abs((t-pts[0])*u*n-i*d*v)
        need(error<=u*n and error*2<d*v,"解码时间与原交付节奏不符，核对缺帧和时间基准")

def curve_segment(raw, ref):
    c=obj(raw.get("curve"),"局部曲线原始回读")
    for k in ("control","axis","time_source"):
        word(c.get(k),"曲线 "+k)
        need(c[k]==ref[k],"局部曲线输入、轴或时间源与计划不一致")
    keys=c.get("keys")
    need(isinstance(keys,list) and len(keys)>=2 and
         all(isinstance(row,list) and len(row)==2 and all(map(number,row)) for row in keys)
         and all(b[0]>a[0] for a,b in zip(keys,keys[1:])),"须提供按输入递增的实际曲线键值")
    times=[row[0] for row in keys]
    span=c.get("span")
    need(isinstance(span,list) and len(span)==2 and all(map(number,span)) and
         any(times[i:i+2]==span for i in range(len(times)-1)),"选段两端必须是回读中的相邻键")
    mode=c.get("interpolation")
    need(mode in ("Linear","Constant","Cubic"),"必须核实选段的实际插值")
    if mode=="Cubic":
        tangents=obj(c.get("tangents"),"曲线进出切线")
        need(number(tangents.get("leave")) and number(tangents.get("arrive")),"缺少左右端实际切线斜率")
        word(tangents.get("unit"),"切线单位")
    samples=c.get("inside")
    need(isinstance(samples,list) and len(samples)>=2,"局部曲线至少需要两处无键取值")
    prev=span[0]
    for item in samples:
        need(isinstance(item,list) and len(item)==2 and all(map(number,item)) and
             prev<item[0]<span[1],"原始曲线取值必须严格位于相邻键间且递增")
        prev=item[0]
    return c

def local_curve(plan,proof,event):
    old=plan["prior_curve"]
    new=curve_segment(proof,old)
    times={t for t,_ in old["inside"]} & {t for t,_ in new["inside"]}
    need(len(times)>=2,"曲线前后必须有至少两处相同的无键时刻")
    declared=event["checks"]["curve"]
    need(all(new[k]==declared.get(k) for k in ("control","axis","time_source","span","inside","interpolation")),
         "曲线验收与重开回读不符")
    need(any(old.get(k)!=new.get(k) for k in ("keys","interpolation","tangents","weights")) or
         (old["span"]==new["span"] and
          any(t==u and y!=z for t,y in old["inside"] for u,z in new["inside"])),
         "没有读到本次曲线改变，禁止只换取样位置")
    word(declared.get("comparison"),"修改前后的同刻位移、快慢和画面对照")

def visual(root,e,proofs,moving):
    names=unique_names(e.get("views"),"views")
    need(names,"缺少实际观察结果所用的预览")
    movie=set()
    image_hashes=set()
    for name in names:
        p=data_path(root,name)
        with p.open("rb") as f:
            sig=f.read(48)
        pic=sig.startswith((b"\x89PNG\r\n\x1a\n",b"\xff\xd8\xff",b"\x76\x2f\x31\x01",b"BM")) or sig[8:12]==b"WEBP"
        film=(p.suffix.casefold() in (".mp4",".mov",".m4v",".avi",".webm",".mkv") and
              ((sig[4:8]==b"ftyp" and sig[8:12].lower() not in (b"heic",b"heix",b"avif",b"avis",b"mif1",b"heif"))
               or sig[8:12]==b"AVI " or sig.startswith(b"\x1aE\xdf\xa3")))
        need((pic or film) and p.stat().st_size>48,"未识别预览文件 "+name)
        proofs[name]=fingerprint(p)
        if pic:image_hashes.add(proofs[name])
        if film:movie.add(proofs[name])
    if moving:
        need(movie or len(image_hashes)>=2,"动态效果须提供不同时刻的可区分画面或实际视频")
    return movie

def snapshot(record):
    return any(isinstance(record.get(k),(dict,list)) and bool(record[k])
               for k in ("state","stacks","systems","bindings"))

def submit(path):
    path=Path(path).absolute()
    root=folder(path.parent)
    need(path.parent.resolve()==path.parent and path.resolve()==path,"请使用本地工序记录的实际路径")
    e=read_file(data_path(root,path.name))
    state=load(root)
    phase=state["phase"]
    action=word(e.get("step"),"step")
    evidence={path.name:fingerprint(path)}
    def record(key):
        name=word(e.get(key),key)
        need(name!=path.name,"操作说明不能充当现场证据")
        p=data_path(root,name)
        raw=read_file(p)
        actual=raw.get("target",raw.get("asset"))
        need(actual==e.get("target"),"证据与本次目标不一致")
        need(len(raw)>1 and bool(set(raw)-{"target","asset"}),"只有目标名，缺少实际读回内容")
        evidence[name]=fingerprint(p)
        return raw
    if action=="start":
        need(phase=="start","已有工序记录，先查状态，不能清空重来")
        state["plan"]=p=plan_for(e)
        r=record("before")
        need("batch" not in r,"开工基线不得带旧批次")
        p["before_digest"]=digest(r)
        if not p["systems"]:obj(r.get("state"),"非 Niagara 资产的实际状态")
        if p["scope"]=="local" and "curve" in p["motion"]:
            baseline=obj(r.get("curve"),"局部曲线原始回读")
            need(baseline.get("control")==p["primary"][0],"曲线必须指向唯一返修项")
            p["prior_curve"]=curve_segment(r,baseline)
        need(snapshot(r),"缺少写入前实际状态")
        need(r.get("conflict") is False,"必须先确认写入冲突已排除")
        word(e.get("context"),"实际工程及可写范围")
        return commit(root,state,action,"local" if p["scope"]=="local" else "main",evidence)
    match(state,e.get("target"))
    p=state["plan"]
    if action=="error":
        need(phase=="review","当前没有待核对的写入")
        word(e.get("symptom"),"失败现象")
        return commit(root,state,action,"blocked",evidence)
    if action=="inspect":
        need(phase in ("blocked","review"),"无待排查写入")
        after=record("after")
        need(after.get("batch")==state["batch"],"异常后的回读与当前写入批次不符")
        if not p["systems"]:obj(after.get("state"),"非 Niagara 资产的实际状态")
        need(snapshot(after),"缺少异常后的实际状态")
        need(after.get("conflict") is False,"排查后必须重新确认没有写入冲突")
        for k in ("delta","repair_only"):
            word(e.get(k),k)
        return commit(root,state,action,"repair",evidence)
    need(action in ("main","finish"),"未知 step")
    if action=="main":
        need(phase=="review" and state["task"]=="main","当前不允许确认主体")
    else:
        need((phase=="review" and state["task"] in ("details","local")) or
             (phase=="details" and not p.get("extras") and e.get("no_more_changes") is True),
             "没有通过主体检查或未核对当前写入，不能报完成")
    r=record("proof")
    need(r.get("batch")==state["batch"] and state["batch"],"回读与当前写入批次不符")
    complete=action=="finish"
    if complete and "main_digest" in p:
        need(digest(r)!=p["main_digest"] and e["proof"]!=p["main_proof"],
             "必须提供独立的保存重开回读，不得复用主层证据")
    if not complete:
        p["main_digest"]=digest(r)
        p["main_proof"]=word(e["proof"],"主层回读")
    expected=list(p["systems"])
    if complete:
        expected+=p.get("additional_systems",[])
    faults=[]
    allowed=set(p["primary"])
    if complete:allowed.update(p.get("extras",[]))
    changes=r.get("changed")
    if isinstance(changes,list) and any(isinstance(item,str) and item.strip() not in allowed for item in changes):
        faults.append("出现阶段外写入，须先核查实际变更")
    try:
        checked=verify_systems(r,expected,e)
    except Stop as ex:
        faults.append(str(ex))
    if e.get("matched") is False:
        faults.append("观察结果未达到当前标准")
    if r.get("protected_ok") is False:
        faults.append("受保护项发生变化")
    if r.get("bindings_ok") is False:
        faults.append("绑定核对未通过")
    if r.get("conflict") is True:
        faults.append("发现写入冲突")
    if p["scope"]=="local" and r.get("structure_unchanged") is False:
        faults.append("局部调整改变了结构")
    if r.get("unexpected_changes"):
        faults.append("发现计划外改动")
    if faults:
        commit(root,state,"unsafe_readback","blocked",evidence,faults=faults,
               task=state["task"] if phase=="review" else "main")
        raise Stop("、".join(faults))
    need(digest({k:v for k,v in r.items() if k!="batch"})!=p["before_digest"],"写入前证据不能代替本批回读")
    need(e.get("matched") is True,"未判断画面是否符合该阶段的目标")
    if complete:
        need(r.get("saved") is True,"缺少指定资产已保存的回读")
        need(r.get("reopened") is True,"必须保存后重开核验，未重开不得完成")
    touched=unique_names(r.get("changed"),"changed")
    need(touched,"缺少本次真实变更清单")
    need(allowed==set(touched),"实际变更清单未覆盖本阶段计划")
    if not complete:
        extras=unique_names(e.get("extras"),"extras")
        need(not (set(extras)&allowed),"按层或输入列出辅助项，禁止复用主层标识")
        word(e.get("reason"),"补层依据或无需补层的观察结果")
        new_ns=unique_names(e.get("additional_systems",[]),"additional_systems")
        need((not new_ns or extras) and not (set(new_ns)&set(expected)),"辅助系统必须与新增项匹配")
        additions=e.get("extra_plan")
        need(isinstance(additions,dict) and set(additions)==set(extras),"须逐项核对辅助项的依据、驱动与退出")
        for key in extras:
            values=obj(additions[key],key+" 辅助项的说明")
            for attr in ("gap","driver","exit"):
                word(values.get(attr), key+" "+attr)
        p["extra_plan"]=additions
        p["extras"]=extras
        p["additional_systems"]=new_ns
    if not expected:
        obj(r.get("state"),"非 Niagara 资产的实际状态")
    need(r.get("protected_ok") is True,"未核对受保护项")
    need(r.get("bindings_ok") is True,"未核对绑定和实际输入")
    if p["scope"]=="local":
        need(r.get("structure_unchanged") is True,"局部调整不得新增层或改结构")
    word(e.get("observed"),"看到了什么")
    word(e.get("control"),"可以继续调节的入口")
    check_motion(p,e)
    if "prior_curve" in p:local_curve(p,r,e)
    movie=visual(root,e,evidence,p["motion"]!=["static"])
    check_specialties(p,e)
    if complete:
        word(e.get("handoff"),"本次改动、人工决定和美术调整入口")
        if p["deliver"]=="shot":
            word(e.get("playback"),"目标机位实际回放区间和结果")
            need(r.get("played") is True,"缺少完整回放记录")
            need(movie,"整镜交付必须有对应的实际渲染视频")
            full_playback(p,r,movie)
            check_shot_cues(p,e,r,evidence)
            check_shot_bindings(r, expected)
        if "loop" in p["motion"]:
            check_loop(e,r,evidence)
    return commit(root,state,action,"done" if complete else "details",evidence,checked=checked)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="command",required=True)
    sub.add_parser("catalog")
    sub.add_parser("route").add_argument("event")
    sub.add_parser("submit").add_argument("event")
    sub.add_parser("status").add_argument("run")
    for k in ("claim","require"):
        s=sub.add_parser(k)
        s.add_argument("run")
        s.add_argument("phase")
        s.add_argument("target")
    args=parser.parse_args()
    if args.command=="catalog":
        result=CATALOG
    elif args.command=="route":
        result=plan_for(read_file(Path(args.event)),preview=True)
    elif args.command=="submit":
        result=submit(args.event)
    elif args.command=="claim":
        result=claim(args.run,args.phase,args.target)
    else:
        result=load(folder(args.run)) if args.command=="status" else require(args.run,args.phase,args.target)
        result={k:v for k,v in result.items() if k in ("seq","phase","task","plan","event","faults","batch")}
    print(dump(result))

if __name__=="__main__":
    try:
        main()
    except (OSError,ValueError,Stop,TypeError,KeyError) as error:
        print("STOP "+str(error),file=sys.stderr)
        sys.exit(2)
