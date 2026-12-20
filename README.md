# 塔羅抽牌

輕量的線上塔羅抽牌網站，給遠端解牌用：抽牌者選牌陣、抽牌，再把結果圖分享給解牌者。網站本身不做解牌。

- 完整 78 張偉特塔羅牌（22 張大阿爾克那、56 張小阿爾克那，含宮廷牌），正逆位隨機（使用 `crypto.getRandomValues`）
- 後台可新增、編輯、刪除牌陣，用拖拉的方式擺放牌位，可設定橫放（例如凱爾特十字的阻礙牌）
- 抽完產生結果圖，透過系統分享選單分享（iPhone 上有拷貝照片、儲存影像、AirDrop、LINE 等），也可直接儲存圖片、複製圖片、複製文字
- 純靜態網站，沒有後端、沒有外部相依套件，可免費放在 GitHub Pages

## 牌面圖檔來源

`assets/cards/` 是 1909 年 Pamela Colman Smith 繪製、Rider 出版的原版偉特塔羅（Rider-Waite-Smith）掃描檔，取自 [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Rider-Waite_tarot_deck_(Roses_%26_Lilies))，在美國屬於公有領域。圖檔已裁切並縮成 420×720。檔名對應 `js/cards.js` 裡每張牌的 `id`，想換別的牌組時，用同樣檔名替換即可。

注意：這不是 1971 年 U.S. Games 的重新上色版（那一版牌角印有版權標示）。

## 部署到 GitHub Pages

1. 到 repo 的 **Settings → Pages**。
2. Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾 `/ (root)`，按 Save。
3. 約一分鐘後網址會出現在同一頁，通常是 `https://<帳號>.github.io/Tarot/`。

> 系統分享（Web Share API）只在 HTTPS 下可用，GitHub Pages 預設就是 HTTPS。

## 後台：管理牌陣

後台網址是 `admin.html`（例如 `https://<帳號>.github.io/Tarot/admin.html`），抽牌頁最下方也有小小的「管理牌陣」連結。

第一次使用要設定 GitHub Token，後台才能把牌陣寫回 repo：

1. 到 [GitHub 建立 fine-grained token](https://github.com/settings/personal-access-tokens/new)。
2. Repository access 選 **Only select repositories**，只勾 `Tarot`。
3. Permissions → Repository permissions → **Contents** 設為 **Read and write**。
4. 產生後把 token 貼到後台「GitHub 發布設定」，按「儲存設定」。

之後編輯完按「發布到網站」，後台會更新 repo 裡的 `data/spreads.json`，GitHub Pages 約一分鐘後生效。

Token 只存在你這台裝置瀏覽器的 localStorage。任何人都打得開後台頁面，但沒有 token 就無法發布，所以牌陣不會被別人改掉。

沒有設定 token 時，也可以按「下載 JSON」，再手動把檔案放到 repo 的 `data/spreads.json`。

### 牌陣格式

`data/spreads.json`：

```json
{
  "version": 1,
  "spreads": [
    {
      "id": "three-time",
      "name": "時間之流",
      "description": "過去、現在、未來三張牌。",
      "allowReversed": true,
      "positions": [
        { "label": "過去", "x": 0, "y": 0, "rotate": 0 },
        { "label": "現在", "x": 1, "y": 0, "rotate": 0 },
        { "label": "未來", "x": 2, "y": 0, "rotate": 0 }
      ]
    }
  ]
}
```

- `positions` 的順序就是抽牌順序。
- `x`、`y` 是牌位中心，以「格」為單位：一格寬約 1.25 張牌寬、一格高約 1.12 張牌高，可用小數。
- `rotate` 為 `0`（直放）或 `90`（橫放）。

## 本機預覽

```sh
python3 -m http.server 8000
```

打開 <http://localhost:8000>。直接雙擊 `index.html` 會因為瀏覽器限制而讀不到牌陣檔。

## 檔案結構

```
index.html        抽牌頁
admin.html        牌陣管理
css/              樣式
assets/cards/     78 張偉特牌圖檔
js/cards.js       78 張牌資料
js/render.js      牌面、牌陣版面與結果圖繪製
js/store.js       讀取牌陣
js/app.js         抽牌流程與分享
js/admin.js       後台編輯與 GitHub 發布
data/spreads.json 牌陣資料
```

## 更新後畫面沒變？

GitHub Pages 會讓瀏覽器快取檔案約 10 分鐘。改了 CSS、JS 或牌面圖檔時，請把 `index.html`、`admin.html` 裡的 `?v=` 版本號，以及 `js/cards.js` 圖檔路徑的 `?v=` 一起改成新的值（例如當天日期），使用者重新整理就會拿到新檔案。
