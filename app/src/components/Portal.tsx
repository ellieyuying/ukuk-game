import { GAMES, SOON } from '../games/registry'

// The nostalgic 4399/7k7k-style portal. Only names + emoji icons on the wall;
// click a tile to play. (Category rows, "played" strip etc. can grow later.)
const NAV = ['益智', '合成', '经营', '体育', '文字', '模拟', '消除', '棋牌', '冒险', '休闲', '更多']

export function Portal({
  onSelect,
  played,
  onChrome,
}: {
  onSelect: (id: string) => void
  played: string[]
  onChrome: (action: string) => void
}) {
  const playedGames = played.map((id) => GAMES.find((g) => g.id === id)).filter(Boolean)

  return (
    <div className="portal">
      <div className="topbar">
        <span className="l" onClick={() => onChrome('fav')}>
          收藏本站
        </span>
        <span onClick={() => onChrome('fav')}>保存到桌面</span>
        <div className="search">
          <input placeholder="试试搜 '海'…" />
          <button onClick={() => onChrome('search')}>搜索</button>
        </div>
        <span className="sp" />
        <b onClick={() => onChrome('login')}>登录</b>
        <b onClick={() => onChrome('register')}>注册</b>
        <b onClick={() => onChrome('guess')}>♥ 猜你喜欢</b>
        <b onClick={() => onChrome('skin')}>换肤</b>
      </div>

      <div className="head">
        <div className="logo">
          ukuk<small>UKUK.COM 玩着记单词</small>
        </div>
      </div>

      <div className="nav">
        <a className="home">首页</a>
        {NAV.map((c) => (
          <a key={c}>{c}</a>
        ))}
      </div>

      <div className="banner" onClick={() => onChrome('prize')} title="点我领奖(误)">
        <span className="tag">周年庆</span>
        <div className="marq">
          <span>🎉 ukuk·词汇跃迁计划 13 周年庆 —— 玩着玩着就把单词记住了!每个游戏的动作,就是一个英语短语。点这条横幅有惊喜~</span>
        </div>
      </div>

      <div className="played">
        <div className="ph">🕘 我玩过的</div>
        <div className="pb">
          {playedGames.length === 0 ? (
            <span className="muted">(还没玩过——下面挑一个点进去玩玩~)</span>
          ) : (
            playedGames.map(
              (g) =>
                g && (
                  <div key={g.id} className="pi" onClick={() => onSelect(g.id)}>
                    <div className="ic" style={{ background: g.gradient }}>
                      {g.icon}
                    </div>
                    <span>{g.name.slice(0, 4)}</span>
                  </div>
                ),
            )
          )}
        </div>
      </div>

      <div className="sect">
        <div className="secth">
          <span className="fire">🔥</span>
          <b>热门推荐</b>
          <span className="secth-note">点开就能玩,玩着玩着就记住了</span>
        </div>
        <div className="grid">
          {GAMES.map((g) => (
            <div key={g.id} className="tile" onClick={() => onSelect(g.id)}>
              <div className="thumb" style={{ background: g.gradient }}>
                {g.icon}
                <span className="cat">{g.category}</span>
              </div>
              <div className="t">{g.name}</div>
            </div>
          ))}
          {SOON.map((g) => (
            <div key={g.name} className="tile soon">
              <div className="thumb" style={{ background: 'linear-gradient(#aaa,#888)' }}>
                {g.icon}
                <span className="badge">即将</span>
              </div>
              <div className="t">{g.name}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="foot">
        关于ukuk | 联系我们 | 家长监护 | 意见反馈 | 免责声明
        <br />
        ukuk · 玩着玩着就把单词记住了 · 释义取自 EVP 已验证语料库
        <br />
        <span onClick={() => onChrome('visitor')}>京ICP备笑话号</span> · Copyright © ukuk(demo)
      </div>
    </div>
  )
}
