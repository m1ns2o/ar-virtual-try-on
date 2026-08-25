# 활용 가능한 의상 에셋 후보

2026-08-25 기준 공식 MakeHuman Community 에셋 팩을 검토했다. 현재 OBJ→Meshopt GLB 변환 흐름과 맞고, 카메라 오버레이에서 형태가 구분되는 의상을 우선했다.

## 우선 도입 후보

| 우선순위 | 에셋 | 제안 슬롯 | 라이선스 | 작업량 | 활용 이유 |
| --- | --- | --- | --- | --- | --- |
| 1 | `mindfront_kimono` | `outerwear` | CC0 | 낮음 | 원본·Unity 프리팹이 이미 저장소에 있어 웹 변환과 카탈로그 등록만 필요 |
| 2 | `toigo_shift_dress` | `onePiece` | CC0 | 낮음 | 웹에는 이미 노출되어 있어 Unity 데모 카탈로그만 연결하면 됨 |
| 3 | `cortu_cargo_pants` | `lower` | CC0 | 낮음 | 기존 팬츠 피팅 프로필을 재사용하면서 실루엣 다양성을 크게 늘림 |
| 4 | `toigo_basic_tucked_t-shirt` | `upper` | CC0 | 낮음 | 폴로 셔츠보다 단순한 기본 상의로 색상·패턴 기능 검증에 적합 |
| 5 | `toigo_harem_pants` | `lower` | CC0 | 중간 | 넓은 하의 실루엣용 폭 보정 검증에 유용 |
| 6 | `toigo_long_full_skirt` | `lower` | CC0 | 중간 | 스커트 카테고리를 추가할 수 있으나 전용 실루엣·변형 규칙이 필요 |
| 7 | `toigo_keyhole_neck_dress` | `onePiece` | CC0 | 중간 | 현재 원피스 피팅을 재사용할 수 있는 무릎 길이 대안 |
| 8 | `toigo_dress_with_tiered_skirt` | `onePiece` | CC0 | 중간 | 단색에서도 형태가 잘 드러나는 계단형 스커트 테스트에 적합 |
| 9 | `toigo_male_suit_tie_and_jacket` | `outerwear` | CC0 | 높음 | 정장 카테고리를 제공하지만 다중 재질과 긴소매 피팅 점검이 필요 |
| 10 | `elvs_hooded_sweat_jacket1` | `outerwear` | CC-BY | 높음 | 후드 아우터 수요를 채우지만 Elvaerwyn 표시와 긴소매 보정이 필요 |

## 공식 출처

- [Shirts 01](https://static.makehumancommunity.org/assets/assetpacks/shirts01.html): CC0 티셔츠·스웨터·상의
- [Shirts 02](https://static.makehumancommunity.org/assets/assetpacks/shirts02.html): CC-BY 후드·가디건·긴소매
- [Pants 01](https://static.makehumancommunity.org/assets/assetpacks/pants01.html): CC0 카고·하렘·울 팬츠
- [Skirts 01](https://static.makehumancommunity.org/assets/assetpacks/skirts01.html): CC0 미니·롱·티어드 스커트
- [Dress 01](https://static.makehumancommunity.org/assets/assetpacks/dress01.html): CC0 원피스·기모노
- [Suits 01](https://static.makehumancommunity.org/assets/assetpacks/suits01.html): CC0 남녀 정장

도입할 때는 각 `.mhclo`/`.mhmat`의 저자·라이선스를 다시 확인하고 `LICENSES.md`, Unity 카탈로그, 웹 카탈로그에 같은 정보를 기록한다. 스커트와 아우터는 각각 전용 실루엣과 소매 피팅 테스트를 먼저 추가한다.
