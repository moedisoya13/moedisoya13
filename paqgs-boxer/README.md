# paqgs-boxer

원화의 두 체형(인파이터, 아웃복서)을 **skinned quad Gaussian splat**으로 만든 캐릭터와 그 도구입니다.
그림은 이 캐릭터들이 기준이고, 모션의 형식은 `../pixel-boxer`에서 가져올 예정입니다(순서: 인물 모델링 완성 → QC → 액션 이식 시험; `../pixel-boxer/docs/pending.md` 2026-12-15 절).

```sh
npm install                       # three, vite, typescript (벤치와 타입 검사에만)
python3 -I tools/build.py all     # 원화(tools/art/) → src/splatData.ts   (--debug <폴더>: 중간 그림, --no-write: 쓰지 않음)
npm run bench                     # http://localhost:5198/bench/index.html (window.__S)
node bench/check.mjs <debug> <out>            # 원화를 그린 자세의 정면과 턴어라운드를 그림
python3 -I tools/compare.py <debug> <out>     # 정면을 원화와 대조 (실루엣 IoU, 색 PSNR)
node bench/qc.mjs <qc> && python3 -I tools/qc.py <qc>   # QC 시트 <qc>/<이름>_qc.jpg (원화 자세 한 바퀴 + 가드 · 스트레이트)
npm run typecheck
```

3D 소스(메시)에 원화를 입히는 도구 `tools/mesh/`. 소스는 `tools/art/infighter.fbx` · `ourboxer.fbx`(이름은 `.fbx`지만 FBX 본체와 텍스처를 담은 zip 묶음)를 `tools/mesh/src/<이름>/model.fbx · basecolor.jpg`로 풀어 씀(`src/`는 커밋하지 않음; 다른 곳이면 `PAQGS_MESH_SRC`). `tools/art/infighter_2.fbx` · `ourboxer_2.fbx`는 같은 메시를 부위별 조각(`_part_N`; 글러브 · 머리 · 머리카락 · 허리띠 · 트렁크 · 양말 · 신발은 따로, 맨살은 근육 덩어리처럼)으로 나눈 판으로, 텍스처는 새 UV로 다시 구운 것(인파이터는 조각 경계에 흰 금; 쓰지 않음). `tools/mesh/src/<이름>_2/`로 풀어 몸 칠의 부위 라벨로만 씀:

```sh
for p in infighter:infighter outboxer:ourboxer infighter_2:infighter_2 outboxer_2:ourboxer_2; do n=${p%%:*}; d=tools/mesh/src/$n; mkdir -p $d && unzip -q -j -o tools/art/${p##*:}.fbx -d $d && (cd $d && mv *.fbx model.fbx && mv *_basecolor.jpg basecolor.jpg); done
python3 -I tools/mesh/paint.py <infighter|outboxer> <out>     # 원화를 투영한 머리, 18방향 <out>/paint_<이름>.jpg
python3 -I tools/mesh/compare.py <infighter|outboxer> <out>   # 원화마다 같은 카메라로 본 머리와 나란히 <out>/qc_<이름>.jpg
python3 -I tools/mesh/grid.py <이름> <석상 1..5> <yaw,...>      # 랜드마크를 읽을 격자 렌더 (landmarks.MESH)
python3 -I tools/mesh/rig.py <infighter|outboxer> <out>       # 관절 22 + root · 가중치, 자세를 준 렌더 <out>/rig_<이름>.jpg · _weights.jpg · .json
python3 -I tools/mesh/body.py <infighter|outboxer> <out>      # 턴어라운드로 칠한 몸(머리는 paint.py): 8방향 · 그림과 나란히 · 가드와 스트레이트 <out>/body_<이름>.jpg
python3 -I tools/mesh/splats.py <infighter|outboxer> <out>    # 칠한 메시에서 뽑은 splat <out>/splats_<이름>.json · .bin.gz · _atlas.webp, QC(메시와 같은 카메라로 나란히, 석상 · 머리 · 가드 · 스트레이트) <out>/splats_<이름>.jpg
python3 -I tools/mesh/mass.py <infighter|outboxer> <out>      # 뼈별 무게 · 무게 중심 <out>/mass_<이름>.json, QC(자세마다 무게 중심과 발바닥 지지면) <out>/mass_<이름>.jpg
cp <out>/splats_<이름>.json <out>/splats_<이름>.bin.gz <out>/splats_<이름>_atlas.webp public/splats/   # 런타임이 읽는 곳(커밋함)
python3 -I tools/mesh/runtime_qc.py public/splats <out>   # (npm run bench를 켜 둔 채) 브라우저(src/splat.ts · rig.ts)와 Python QC를 같은 카메라 · 자세로 픽셀 대조, 무게 중심 대조 <out>/runtime_<이름>.jpg · runtime_qc.json
node tools/motion/clip.mjs <out>/src.json 1-2-3 5m [cover=1] [from]   # pixel-boxer의 콤비네이션 하나를 60 fps 클립으로(관절 회전 · 위치, 그쪽 무게 중심, 상대의 머리 · 글러브, 주먹 단계). cover 0: 상대가 손을 내림, from: 상대와의 거리(m). pixel-boxer는 읽기만 함
node tools/motion/bake.mjs <out>/src.json public/splats/splats_<이름>.json public/clips/1-2-3_<이름>.json   # 새 인물의 뼈대로 옮겨 구움(src/retarget.ts)
python3 -I tools/motion/clip_qc.py <이름> public/clips/1-2-3_<이름>.json <out>/src.json <out>   # 프레임별 물리 QC <out>/clip_<이름>_clip.json · .jpg
node bench/clip.mjs public/clips/1-2-3_<이름>.json <out>/play # (npm run bench를 켜 둔 채) 런타임으로 클립을 재생해 프레임마다 그림, 무게 중심 <out>/play/<이름>_com.json
node tools/motion/author.mjs public/splats/splats_<이름>.json public/clips/1-2-3_new_<이름>.json [first=34] [gaps=18,24]   # 새 모션 문법(src/motion.ts)으로 쓴 1-2-3(주먹마다 스텝)을 인물의 뼈대에서 풀어 구움. 스텝 없이 쓴 주먹이 있거나 진자 법칙을 어기면 굽지 않음. 주먹마다 빗나간 거리 · 팔이 펴진 정도 · 팔꿈치 각 · 궤도 길이 · 최고 속도를 찍음
python3 -I tools/motion/clip_qc.py <이름> public/clips/1-2-3_new_<이름>.json - <out> new   # 문법으로 쓴 클립의 물리 QC(원본 클립 자리에 `-`: 발이 디딘 프레임은 클립이 적은 `down`을 따르고, 바닥이 밀어야 하는 자리 `pushed`를 더 잼)
```

- `fbx.py` 바이너리 FBX 읽기. `figure.py` 시트의 다섯 석상 중 하나를 떼어 m 단위로(부스러기 제거, 구멍 메움: 40변 이하, 8변을 넘는 것은 가운데 점에서 부채꼴로, 고리의 중간 밝기보다 어두운 조각은 그 밝기로, 아틀라스 틈까지 늘어난 UV는 이웃의 한 점으로; 석상에서 몸에 붙은 글러브는 떼어 냄: `FREE`, 면 그래프의 최소 절단으로 오목한 주름을 따라 자르고 양쪽 구멍을 자른 고리의 평면에서 귀 자르기(ear clipping)로 막음), 래스터화. `origin`을 주면 삼각형마다 소스에서의 번호도(구멍을 막은 것은 -1).
- `parts.py` 두 번째 소스의 조각을 읽고(조각마다 이동만 있음), `figure()`의 삼각형마다 위에 놓인 조각을 붙임(중심점이 1e-4 안에서 같은 소스 삼각형; 인파이터는 87개가 짝이 없어 구멍 메움처럼 이웃에서 받음).
- `rig.py` pixel-boxer 뼈대(`src/rig/skeleton.mjs`)의 관절 22개와 root를 메시에 넣음(1:1 이름 대응 `SOMA`: `abd` = 허리 원판 `Spine1`, 가슴은 `spine2` · `chest`, 발가락 `toe` = `ToeBase`). 관절 높이는 격자 렌더 · 수평 단면에서 읽은 값(`LEVELS`; 무릎 · 팔꿈치 · 손목은 가장 가는 곳, 어깨는 삼각근 공의 가운데, 고관절은 트렁크가 아닌 몸의 비례로), 위치는 단면의 중심 · 앞뒤 가운데(몸통 관절과 좌우 짝 관절은 그 높이 몸의 양옆 가운데 기준), 허리(`abd`)는 몸통이 가장 가는 높이, `spine2`는 허리와 가슴의 가운데, 발가락은 신발 길이의 68 %(뒤꿈치에서) 단면의 가운데, 머리는 귀 랜드마크. 가중치는 Pinocchio식 열 확산(코탄젠트 라플라시안, `HEAT` 10, 뼈 넷까지): 꼭짓점이 속한 뼈는 뼈에서 수직으로 쏜 빛이 몸을 나가는 점에서 표면을 따라 가장 가까운 뼈(트렁크에 닿은 글러브 · 몸 옆의 팔이 서로의 뼈를 받지 않음), 턱선 · 뒤통수 위는 머리만. 쇄골은 어깨 관절 못 미쳐까지만 당김(`REACH`, 삼각근은 팔과 함께). rest 자세는 팔다리를 곧게 내린 자세, `bind`는 석상 자세로 돌리는 국소 회전(three.js Euler XYZ, 3축). QC 자세는 `bench/qc.mjs`의 가드 · 스트레이트와 웅크림 · 허리 비틀기 · 발끝 서기 · 팔 들기(가슴의 회전은 pixel-boxer의 `trunk`처럼 `spine2` : `chest` = 0.4 : 0.6, 숙임 · 옆굽힘은 반반).
- `landmarks.py` 메시(격자 렌더에서 읽은 픽셀)와 원화(시트 픽셀)의 같은 이름 점: 눈 · 눈썹 · 코 · 입 · 턱 · 귀 · 윤곽.
- `project.py` 원화마다 랜드마크로 카메라(회전 · 축척 · 이동)를 맞추고, 남는 어긋남은 매끈한 휨(thin-plate spline)으로. 원화 카메라에서 가려진 면은 칠하지 않음. 옆 · 3/4 그림은 좌우를 뒤집어 반대쪽에도.
- `paint.py` 정면 그림을 맨 위에, 옆 · 뒤 · 3/4를 그 아래, 메시 텍스처를 바닥에 겹침(면이 그림을 정면으로 볼수록 불투명). 그림끼리의 색은 채널별 배율만으로 정면 그림에 맞춤. 아웃복서의 컬은 형상이 있으므로 메시 자체의 칠을 원화의 머리색으로 맞춰 씀(머리칼 판정: 옅은 색 또는 금색 색상, 피부는 붉은 주황). 아웃복서도 턴어라운드의 뒷모습을 씀(귀 · 머리칼 아래 끝 · 목 윤곽 랜드마크). 아웃복서의 귀 뒤(뒷목)에서는 원화의 그늘을, 컬에서는 메시 칠의 그늘을 옅게 함(`LIFT`: 피부 · 머리색보다 어두운 만큼의 35 % · 50 %만 남김; 원화가 그린 머리칼 그늘이 메시의 머리칼과 맞지 않음). 아웃복서의 턱 아래 선은 랜드마크(`jaw1/2_R/L`)로 메시의 턱선에 맞추고, 턱선 위(얼굴)에서는 정면 그림을 더 정면을 향한 면에만 씀(`FACE_RAMP`). 두 인물의 눈은 원화의 눈 상자를 4배로 키워 가장자리만 가파르게 한 그림에서 칠하고(`EYES`, `paper.crisp`), 눈 둘레에서는 정면 그림이 더 비스듬한 면과 눈썹 뼈에 가려진 주름까지 칠함(`FACE_RAMP`보다 우선; 메시의 흰자는 머리칼로 보지 않음). `under`를 주면 턱 7 cm 아래부터는 메시 텍스처 대신 그 색(몸의 칠)을 바닥에 깖(턱 3 cm 아래부터 섞음).
- `body.py` 몸을 턴어라운드의 정면 · 뒤 · 옆(뒤집어 반대쪽도)으로 칠함. 석상은 이 그림들로 만든 것이라 팔다리가 늘어진 정도만 다름(최대 40 px): 그림마다 메시를 그 쪽에서 본 렌더(메시 자체 색)를 그림에 광류(DIS)로 맞추고, 그 흐름을 뼈마다 2D 아핀 하나씩(`rig.py`의 가중치로 섞음: 2D 선형 블렌드 스키닝, 강건 맞춤)으로 다시 맞춰 그림을 메시 위로 당김(흐름만으로는 윤곽은 맞지만 트렁크 줄무늬가 덩어리로 찢어짐). 면마다 정면 그림을 맨 위에, 그림을 정면으로 볼수록 불투명(`RAMP`). 그 아래는 메시 텍스처를 조각(`parts.py`)마다 그림의 색으로 맞춘 것: 채널별 배율, 메시 자체 음영은 조각의 중앙값(그림이 칠한 색)과의 차이로 줄임(`FLAT`: 맨살은 밝은 쪽 15 % · 어두운 쪽 40 %, 나머지는 어두운 쪽만 40 %; 석상의 주먹은 아래를 향해 너클이 그늘인데 가드에서는 앞을 봄), 맨살이 아닌 조각은 그림이 칠한 색 다섯 개 중 가까운 쪽으로 75 % 당김(`PALETTE`), 큰 구멍을 막은 면은 조각의 중앙값. 그림끼리는 옆 → 정면, 뒤 → 옆, 전체를 머리의 칠에 맞춤. 머리와 목은 `paint.py`(`under`로 몸의 칠 위에).
- `splats.py` 칠한 메시(석상 자세)의 표면에 원판 splat을 Poisson 원판 간격(반지름의 0.7배; 법선이 73°보다 벌어진 것끼리는 세지 않아 귀 · 컬의 양면이 각자)으로 놓음. 반지름은 몸 12 mm · 머리 6 mm(턱 2 cm 아래부터 10 cm 아래까지 섞음), 바깥으로 굽은 곳은 원판 가장자리가 표면에서 `BEND` 1 mm 넘게 뜨지 않도록 줄임(`RMIN` 3 mm까지; 컬 끝 · 신발 밑창 가장자리 · 팔다리 윤곽). splat의 칠은 한 색이 아니라 아틀라스의 그림을 읽음: splat을 26방향 · 텍셀(몸 1.5 mm, 머리 0.75 mm) 단계별로 닿는 것끼리 묶고, 아틀라스를 아끼는 쪽으로 이웃끼리 합친 패치(모든 splat이 패치 방향에서 45° 안, 텍셀 차이 30 % 안)마다 표면을 그 방향으로 곧게 그려 원판들의 합집합만 남기고 스카이라인으로 쌓음(패치 밖으로 삐져나온 원판도 아래 표면을 찾음: 이음매 없음). splat마다 중심의 아틀라스 위치와 두 축이 거기서 어떻게 놓이는지(2×2 사상), 뼈 넷까지의 가중치(`rig.py`). 그리기는 `src/splat.ts`처럼 불투명, 가우시안이 옅어진 곳에서 디더로 자름, 중심에서 멀수록 가라앉혀 겹친 원판은 가까운 중심이 이김. `pack_splats`가 런타임 형식(three.js 좌표, 리틀 엔디언 배열: 중심 uint16×3 · 축 int8×6 · 아틀라스 위치 uint16×2(1/16 텍셀) · 2×2 사상 int8×4 · 뼈 uint8×4 · 가중치 uint8×4(합 255), meta JSON, 아틀라스 WebP 92). meta에는 뼈대(뼈 · 부모 · `ref` · `bind` · `lift`)와 `mass.py`의 뼈별 무게(`mass`: kg · 점수 · 뼈 틀의 무게 중심)도. QC는 쓴 파일을 다시 읽어(`unpack_splats`) 그림. 디더의 행은 `gl_FragCoord`처럼 아래에서 셈.
- `mass.py` 뼈마다 무게(점수: 움직이는 전체의 %, 합 100)와 무게 중심. 몸을 5 mm 칸으로 채우고(세로줄마다 표면을 드나드는 사이), 칸마다 가까운 표면 점 8개의 스킨 가중치로 뼈에 나눔(메시가 움직이는 대로; 그래서 삼각근 · 가슴 옆은 상완에, 엉덩이는 허벅지에 붙어 Dempster의 해부학적 구획과 그룹별로 다름). 살은 1 kg/L. 입은 것(`PIECES`: 둘째 소스의 조각, 조각별로 칠한 렌더에서 읽음)은 살이 아님: 글러브 속 손은 몸의 0.6 %(Dempster) + 글러브 0.28 kg, 신발 속 발은 1.45 % + 신발 0.4 kg(커프 · 발목 칼라 속은 살), 트렁크 속 다리는 밑단 바로 아래의 맨다리 단면에서 고관절 높이의 몸 단면까지 고르게 굵어진다고 보고 나머지는 공기, 아웃복서의 컬은 0.1 kg/L(두개골은 머리가 맨 인파이터의 것을 눈에 맞춰 얼굴 크기로). 뼈마다 무게 중심을 그 뼈의 rest 자세 틀(관절 기준, three.js 축)로도 줌(`local`): 런타임이 뼈 자세로 옮겨 더하면 스키닝과 정확히 같은 무게 중심. QC는 석상 · `rig.py`의 자세들을 바닥에 세워 무게 중심과 발바닥 지지면(바닥 2 cm 안의 점들의 볼록 껍질), pixel-boxer의 비율(`rig/body.mjs` `SEGMENTS`)을 이 뼈대에 놓은 무게 중심과 견줌. 발끝 서기는 발목에서 기울여(1° 단위) 무게 중심을 지지면 가장 안으로 맞춘 것도.

T자세 GLB 인물(`tools/art/swarmer.glb` · `slugger.glb`: 메시 하나와 basecolor · normal · roughness/metal 텍스처, 뼈대 · 스킨 없음). 인물마다 카드 `tools/characters/<이름>.json`(소스 파일, 키, 눈으로 읽은 관절 높이가 있으면 `levels`). 인물 추가 = GLB + 카드:

```sh
python3 -I tools/mesh/model.py <swarmer|slugger> <out>        # 관절 · 변형 뼈 · 가중치(<out>/model_<이름>.npz에 저장해 다시 씀), 손가락 길이 · 무게를 찍고 T자세(관절 점) · rest · 가드 · 스트레이트 <out>/model_<이름>.jpg
python3 -I tools/mesh/splats.py <swarmer|slugger> <out>       # 형식 2 splat(가중치 기울기 포함)과 QC, 위와 같은 <out>
python3 -I tools/mesh/deform_qc.py <이름> <클립.json>[,<클립.json>...] <out> [lbs|lbs-notwist|dq ...]   # 살의 늘어남 · 눌림 <out>/deform_<이름>.json · .jpg
```

- `glb.py` .glb 읽기(메시 하나, 텍스처, 노드 · 스킨 · 애니메이션이 있는지).
- `model.py` T자세 메시 하나에서 인물을 세움. 관절 높이는 윤곽(팔꿈치 · 손목 · 무릎은 가장 가는 곳 등), 손가락은 손등에서 끝까지 2 mm 단면을 따라간 윤곽 넷(검지부터). 뼈대는 둘:
  - 조종 뼈대: `rig.py`의 22관절 + root(모든 인물 공용, 클립 · 문법 · 물리가 아는 것).
  - 변형 뼈대(`DEFORM`, 인물마다 다를 수 있음, 애니메이션하지 않고 조종 관절에서 규칙으로 계산): 위팔 · 아래팔 · 허벅지마다 twist 뼈 둘(`.t0` 관절 쪽: 휨만, `.t1`: 비틀림의 절반, 팔다리 뼈 자신: 전부). 규칙: 바인드 이후의 국소 회전을 휨(swing)과 제 길이 축의 비틀림으로 나눠 비틀림의 t만 실음. 손가락마다 세 마디(`fing<i><L|R>`, `.2`, `.3`; 마디는 손가락 길이의 0.5 · 0.78): 주먹에서 손가락마다 제 축(손가락 방향 × 손바닥 방향)으로 85° · 100° · 70°. 엄지는 뼈 하나: 쥔 검지 가운데 마디 바깥 1.5 cm를 가리키는 가장 작은 회전. 주먹을 쥔 정도(`fist`, 0 = T자세의 편 손)로 곱함.
  - 가중치는 열 확산(뼈 넷까지), 턱선 위는 머리만. 무게 · 무게 중심(`masses`, 변형 뼈는 제 조종 뼈에 합침; 손가락 몫은 쥔 자리로) · 모양(`shape`: 발바닥, 머리 · 주먹 공)은 `mass.py` · `rig.py`와 같은 방식으로 meta에.
- `deform_qc.py` 살이 얼마나 늘어나고 눌리는지: 점마다 표면을 따라 이웃(약 1.2 cm, splat 하나 크기)의 T자세 → 자세 사상을 자세의 면 안에서 맞춰 두 특이값(늘어남 s1, 눌림 s2)을 잼. 1.7배 넘는 늘어남(굳은 splat이 떨어져 구멍), 0.6배 아래 눌림(접힘)을 넓이 비율 · 조종 뼈별 · 가장 나쁜 프레임으로. 어깨 · 겨드랑이 확대 시트.
- 형식 2 splat(meta `v: 2`, splat당 36바이트 = 형식 1의 28바이트 + 가중치 기울기 int8×8): splat의 뼈 넷마다 원판의 두 축 방향으로 반지름 하나만큼 갈 때 가중치가 얼마나 바뀌는지(`splats.py` `gradients`: 축 끝에서 같은 쪽을 향한 가장 가까운 표면 점들의 가중치, 중심 차분). 런타임(`src/splat.ts`)과 `splats.py` `posed`가 같은 식으로 움직임: 중심은 제 가중치로, 두 축의 끝은 (가중치 + 기울기)를 그 합으로 나눈 가중치로 스키닝하고, 네 모서리 = 중심 ± 움직인 두 축. 그래서 원판이 밑의 살과 함께 늘어나고 돌아 이웃 원판과 계속 겹침. 로더는 형식 1도 그대로 읽음(기울기 0).
- `src/rig.ts`는 meta의 `deform`(이름 · 부모 · 규칙 · `ref`, twist의 `t`, 손가락의 주먹 회전 `curl`)으로 변형 뼈를 조종 뼈 뒤에 만들고, 조종 뼈가 바뀔 때마다(`frame` · `sheetPose` · `refresh`) 위 규칙으로 맞춤(`fist`: 주먹을 쥔 정도). `runtime_qc.py`가 같은 규칙을 meta만으로 계산해 브라우저와 대조함.

- `tools/build.py` 원화의 정면을 종이에서 떼어 몸의 부분으로 나누고, 옆모습(`tools/turn.py`)으로 앞뒤 두께를, 뒷모습으로 등의 그림을 얻어 방향 있는 가우시안 원판(surfel)으로 뽑습니다. splat마다 뼈 넷까지의 가중치.
- `src/splat.ts` 불러오기와 셰이더. 원화 splat(`loadSplats`, `splatMesh`: 뼈 텍스처로 스키닝, 보는 방향에 따라 정면 · 뒷면 · 옆면 그림을 고름)과 칠한 메시의 splat(`loadMeshSplats(이름, '/splats/')`, `meshSplatMesh`: `public/splats/`의 세 파일, 아틀라스를 2×2 사상으로 읽음; 원판 자름 · 디더 · 가라앉힘 · 필터를 `splats.py` render와 같게, 아틀라스는 저장된 sRGB 값으로 거르고 셰이더에서 선형으로). `src/rig.ts` `Rig`: 원화 모델은 관절 20개(z축 bind), 칠한 메시 모델은 meta의 뼈대(관절 22개 + root, Euler XYZ bind)와 `centreOfMass()`(뼈마다 무게를 뼈 틀의 무게 중심에 두고 더함: 스키닝과 같은 값), `sheetPose`가 모든 관절을 다시 놓음.
- `src/retarget.ts` pixel-boxer의 한 프레임(관절마다 회전 · 위치)을 새 인물의 자세로 옮김. 의존 없는 순수 계산이라 브라우저와 node가 같은 파일을 씀
  - 길이는 다리 길이 비율로 맞춤(인파이터 1.126, 아웃복서 1.217).
  - 발: 발볼(발가락 관절)을 원본 자리에 두고 발 · 발가락은 원본처럼 돌림. 무릎은 이 인물의 허벅지 · 정강이 길이로 풀고 원본과 같은 쪽으로 굽힘. 다리가 모자라면 골반을 내림.
  - 몸통 · 팔: 관절마다 원본처럼 돌림(쉬는 자세의 차이만 바로잡음: 팔은 내린 팔 ↔ T자, 다리 · 발은 모델이 선 발끝 벌림). 주먹 모양은 그대로, 닿는 거리는 인물의 팔 길이.
  - 글러브: 제 머리에 원본보다 깊이(두 구 반지름 합에 대한 비율) 들어가면 머리 밖으로 곧게 밀고 팔꿈치를 굽혀 맞춤.
  - 무게: 이 인물의 뼈별 무게로 계산한 무게 중심이 원본의 무게 중심(길이 비율만큼 키운 자리) 위에 오도록 골반을 바닥 위에서 옮김.
- `tools/motion/clip.mjs` · `bake.mjs` 클립 뽑기와 굽기. 구운 클립(`public/clips/`)은 프레임마다 골반 이동과 뼈별 quaternion이고, `Rig.frame(move, q)`가 재생함
- `src/m3.ts` 3×3 행렬 · 벡터 도우미(retarget.ts와 motion.ts가 같이 씀)
- `src/motion.ts` 새 모션 문법. 동작을 "몸이 무엇을 하는가"로 적고 프레임마다 인물 자신의 뼈대(길이 · 무게)에서 풂
  - 적는 것(`Controls`): 골반 · 가슴의 회전, 숙임, 골반 높이 `h`, 발마다(`Foot`) 돌린 각 · 뒤꿈치를 든 각(볼을 축으로 돎) · 볼의 바닥 자리 `at` · 뜬 높이 `lift` · 디뎠는지 `down`, 어깨 내밀기, 글러브마다 가드에서 목적지까지의 진행 `s`(직선 또는 굽은 길), 팔꿈치가 향하는 쪽, 무게 중심이 올 바닥 자리 `over`
  - 무게(`carry`): 무게 중심을 직접 적지 않고 "바닥이 미는 자리"(발밑 압력점: 뒷발 볼과 앞발 사이의 비율, 한 발이 뜨면 디딘 발 밑)를 적음. 무게 중심은 진자 법칙 c'' = (g / 높이)(c − p)을 따르는 길 가운데 앞뒤로 달아나지 않는 단 하나(압력점을 e^(−ω|t−s|)로 평균, ω = √(g / 높이), 앞뒤 약 0.3 s)로 정해짐. 그래서 발을 떼기 전에 무게가 먼저 실림. 첫 프레임과 끝 프레임에 가만히 서 있도록 동작 앞뒤의 조용한 구간에 압력점을 조금 옮기는 양 둘을 풂
  - 푸는 것(`solve`): 발 → 몸통(골반에서 가슴까지 나눠 돌림, 머리는 앞을 봄) → 다리(두 마디 IK, 닿지 않으면 골반을 내림) → 글러브(안 치는 손은 머리 옆 가드 자리) → 팔(어깨 · 팔꿈치 IK, 팔뚝과 글러브는 한 덩어리) → 골반을 바닥 위에서 옮겨 무게 중심(뼈별 질량)을 `over`에 올림
  - 시간(`track`): 값과 그 시각(프레임)을 적고 사이를 이음(`io` 천천히 출발 · 도착, `in` 도착할 때 가장 빠름 = 타격, `out` 멈추며 도착). 사슬은 시각을 어긋나게 적어 만듦(골반 → 가슴 → 어깨 → 주먹)
  - 스텝(`Step`, `stepping`): 앞장서는 발(`lead`)이 `lift`에 떠서 `land`에 `d`(x, z)만큼 옮겨 디디고, 다른 발이 `off`~`on`에 같은 만큼 따라옴(스텝 앤 드래그: 스텝 뒤 자세는 같음). 뜬 높이는 다리 비율로 `high`.
  - 규칙: 공격은 늘 스텝을 밟음. 주먹(`Blow`)마다 자기 스텝(`step`)이 있고, `steppedBlows`가 스텝이 없거나 2 cm보다 짧거나 주먹과 동떨어진 때(주먹이 가드를 떠나기 10프레임 전보다 이르거나 닿은 뒤)를 찾아냄. `author.mjs`는 그런 동작을 굽지 않음
  - 규칙: 스텝은 늘 진자 법칙을 지킴(`pendulumHeld`). 무게 중심은 적지 않고 적은 압력점의 진자 길(`carry`)이어야 하고(0.1 mm 안), 압력점은 매 프레임 디딘 발바닥(`sole`: pixel-boxer의 27 × 10 cm × 인물 비율, 뒤꿈치를 6°보다 들면 볼과 발가락만) 안이어야 하고, 처음과 끝 프레임에 정지(속도 0.5 cm/s 아래, 압력점 위 1 mm 안). `author.mjs`는 어긴 동작을 굽지 않고, 풀린 몸의 무게 중심도 진자 길에서 1 mm 안인지 봄
  - `oneTwoHook` 1-2-3, 주먹마다 스텝. 잽: 앞발이 잽 밑에서 앞으로 나가 잽이 닿은 2프레임 뒤에 디딤(떨어지며 침). 스트레이트: 뒷발이 밀고 앞발이 미끄러지듯 나가 2프레임 뒤에 디딤. 훅: 앞발이 왼쪽으로 나가 디딘 뒤 그 발 볼을 축으로 돌며 침. 셋 다 뒷발이 따라옴. 발 사이 무게 옮김마다 3프레임. 압력: 한 발이 뜨면 디딘 발 밑, 훅에서 앞발 쪽 0.75. 스텝 길이는 7 · 5 · 8 cm(× 인물 비율)로 적고, 셋을 함께 풂: 상대까지의 거리(잽이 팔 0.95에서 닿음), 스트레이트에서 가슴이 도는 각(0.92에서 닿음), 훅 스텝의 방향(훅이 팔꿈치 92°쯤에서 닿음; 90°가 바로 옆, 그 이상은 조금 뒤로). 주먹이 닿는 자리는 같은 체격 상대의 턱 높이 머리 겉(머리 + 글러브 반지름의 0.8): 스트레이트는 앞면, 훅은 왼쪽 뺨
- `tools/motion/author.mjs` 문법으로 쓴 동작을 구운 클립 형식으로 씀(`written: true`, `steps`, `target`, `blows`, `said`, 프레임마다 `down` · `press` · `com` · `over` · `glove`)
- `tools/motion/clip_qc.py` 구운 클립을 메시에 입혀 프레임마다 봄: 디딘 발의 신발 바닥 높이와 미끄러진 거리, 무게 중심이 디딘 발바닥의 볼록 껍질 안쪽으로 몇 cm인지(pixel-boxer의 규칙: 밖에 0.3 s 넘게 머물면 넘어짐), 속도가 실어 가는 자리, 무게 중심의 속도 · 가속(g), 글러브가 머리 · 서로에게 들어간 깊이. 원본 클립도 같은 잣대로 잼
- meta의 `shape`(`rig.py` shape): 쉬는 자세에서 신발마다 가장 낮은 점의 높이(`sole`), 머리 · 글러브에 맞춘 구(`balls`). 리타깃이 발을 바닥에 놓고 글러브를 머리에서 떼는 데 씀
- `tools/mesh/runtime_qc.py` 런타임 QC: 같은 파일을 브라우저(`bench/mesh.html` · `mesh.ts`, `bench/mesh.mjs`가 그림, 안티에일리어싱 없음)와 `splats.py` render로 같은 정사영 카메라 · 자세(석상 · 머리 · rest · 가드 · 스트레이트 · 허리 비틀기 · 발끝 서기)에서 그려 픽셀 대조(윤곽 IoU, 같은 색 비율, 2단계 안, PSNR), 무게 중심은 `rig.py`의 모든 자세에서 meta로 Python이 더한 값과 대조.
- 원화: `tools/art/`(무손실 WebP). 인물마다 콘셉트 시트(정면을 뽑는 그림)와 턴어라운드 시트(옆 · 뒤). 아웃복서의 등은 콘셉트 시트의 뒷모습(팔이 몸에서 떨어져 있음)에서 얻습니다. `outboxer_sheet2.webp`는 2026-12-15에 다시 받은 아웃복서 시트로, `outboxer.webp`와 픽셀까지 같은 그림입니다(빌더는 쓰지 않음).
- QC: `bench/qc.mjs`가 원화 자세로 한 바퀴(45°마다)와 싸우는 자세 둘(가드, 스트레이트)을 다섯 방향에서 그리고, `tools/qc.py`가 인물마다 한 장으로 붙입니다.
