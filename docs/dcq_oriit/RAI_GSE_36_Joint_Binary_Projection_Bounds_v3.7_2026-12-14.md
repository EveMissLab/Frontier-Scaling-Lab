# RAI-GSE-36｜多重相位投影與聯合差異的精確界限

- v3.7.0；2026-12-14；EveMissLab / Frontier-Scaling-Lab
- 前置：P33–P35；既有歷史檔案保持不變。
- 證據級別：finite_mathematical_fixture_only；固定有限二元相位分布的離線數學稽核。

## 1. 固定二元邊際與奇偶觀測

令 $p$ 為同一四狀態空間上的機率分布，按 $(11,10,01,00)$ 排序。指定兩個邊際 $a=P(X=1)$、$b=P(Y=1)$，及奇偶事件 $X\ne Y$ 的機率區間 $[l,u]\subseteq[0,1]$。未指定奇偶觀測時使用 $[0,1]$。令 $x=p_{11}$，則全部相容分布恰為

$$p(x)=(x,a-x,b-x,1-a-b+x),\quad L\le x\le U,$$

$$L=\max(0,a+b-1,(a+b-u)/2),\quad U=\min(a,b,(a+b-l)/2).$$

證明：正規化與兩個邊際等式決定其餘三項；非負性給出 Fréchet 界，奇偶機率為 $a+b-2x$，其區間條件給出剩餘界限。反向逐項代入即得。$L>U$ 當且僅當契約不相容。

## 2. 完整總變差的尖銳區間

第二份分布 $q(y)$ 具有邊際 $c,e$，其聯合參數區間為 $[L',U']$。若兩份契約均相容，定義 $A=a-c$、$B=b-e$、$d=x-y$。差參數的可達區間恰為 $[L-U',U-L']$，因兩個參數可各自獨立取值。直接計算得

$$\mathrm{TV}(p(x),q(y))=f(d)=\tfrac12\bigl(|d|+|d-A|+|d-B|+|d-A-B|\bigr).$$

令差參數上下界為 $s,t$，四個折點 $0,A,B,A+B$ 排序為 $r_1\le r_2\le r_3\le r_4$。則最小值可在 $d_*=\max(s,\min(t,r_2))$ 取得，最大值為 $\max(f(s),f(t))$。理由：絕對值和為凸分段線性函數，在中位數區間 $[r_2,r_3]$ 取得全域最小；限制至閉區間時可將中位數投影到區間，凸性保證最大值在端點。對任一 $d\in[s,t]$，取 $x=\max(L,L'+d)$、$y=x-d$ 即為可行見證。連續函數在連通閉區間的像是閉區間，因此兩端點之間每個距離值皆可達。程式核驗器不依賴中位數選擇或見證生成器，而直接枚舉落在差參數區間內的全部折點與兩端點，並代入分布見證。

## 3. 固定九組實驗

| 案例 | 完整 TV 可達區間 |
|---|---|
| balanced | [0,1] |
| biased_equal | [0,1/5] |
| different_bias | [1/10,2/5] |
| opposite_bias | [4/5,9/10] |
| parity_exact | {1} |
| parity_interval | [1/2,1] |
| identical_parity | {0} |
| boundary | {1/4} |
| incompatible_parity | 不相容 |

對 biased_equal，兩份分布各自兩個邊際均為 9/10，雖然每個二元投影單獨給定時依 P35 可容許完整 TV 上界為 1，兩個邊際共同給定後，完整 TV 上界精確降為 1/5。故不可把各單項尖銳上界直接視為聯合尖銳上界。均衡邊際則仍容許 TV 為 1。若任一契約不相容，回報不相容而非距離零或空區間的端點。

## 4. 驗收與適用範圍

Python 標準庫及 Fraction 精確運算。9 組契約中 8 組相容，提供 16 份上下界見證；1 組由參數區間矛盾證明不可行。另枚舉四狀態全部 35 個四分之一網格分布，共 1225 對分布，按 25 種邊際類別分組，交叉核對 625 種邊際契約的精確端點；再核驗 225 組均衡邊際的奇偶區間配對。新增 12 項測試，累積 527 項，一般與 -O 模式皆通過。

```bash
python -m fsl_rai_gse.joint_projection_bounds --output p36.json
python -m fsl_rai_gse.joint_projection_bounds --verify p36.json
python -m unittest discover -s tests -p 'test_rai_gse*.py'
python -O -m unittest discover -s tests -p 'test_rai_gse*.py'
```

只處理同一已知四狀態空間、兩個二元邊際及指定奇偶區間；不是任意多維投影的一般界限，也不是全域勢的完整定義或真實測量驗證。SHA-256 僅綁定內容，非來源認證。舊 P01 SQLite ResourceWarning 保留。後續可研究固定相位觀測下的三元分布相容性與明示比較條件。
