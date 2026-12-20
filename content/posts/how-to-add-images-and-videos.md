---
title: "示例：文章里怎么放图片和视频"
date: 2026-12-21
tags: ["使用技巧"]
summary: "图片、本地视频、B站与 YouTube 嵌入、购买按钮——这篇文章把能加的东西都演示一遍。"
---

> 这是一篇**示例文章**，专门演示图片和视频怎么放进文章里。你可以照着这些写法，把自己的实拍图和开箱视频放进测评文章。

## 一、图片：先放文件，再写一行字

图片不是直接拖进文章的，分两步：

1. 把图片文件（`.jpg` / `.png` / `.svg` 都行）放进 `static/images` 文件夹
2. 在文章里写 `![图片说明](/images/文件名.jpg)`

下面这张就是真实渲染出来的效果：

![测评配图示意](/images/demo-earbuds.svg)

想给图片加一行居中的说明文字，用这个写法：

```
@image(/images/文件名.jpg | 图：这是图片说明)
```

@image(/images/demo-earbuds.svg | 图：蓝牙耳机选购三要素)

> 小提醒：图片文件名不要带空格和中文，用英文或拼音最稳，比如 `earbuds-01.jpg`。

## 二、视频：可以，三种方式都支持

### 方式 1：自己拍的开箱视频（mp4 文件）

把 `.mp4` 文件放进 `static/videos` 文件夹，然后在文章里写一行：

```
@video(/videos/my-review.mp4)
```

网页上就会出现一个能点播放的视频播放器。**注意视频文件别太大**，控制在 20MB 以内，否则网页加载会慢；长视频建议用下面两种嵌入方式。

### 方式 2：发到 B站 / YouTube，再嵌进来

把视频上传到 B站或 YouTube，然后直接把**视频网页地址**写进括号里，系统会自动换成播放器：

```
@video(https://www.bilibili.com/video/BV1xx411c7mD)
@video(https://www.youtube.com/watch?v=dQw4w9WgXcQ)
```

这种方式最省事：视频存在别人的平台上，不占你网站的空间，加载也快。

### 方式 3：直接用外链视频地址

如果视频文件本身有个网址（`.mp4` 结尾），也可以直接写：

```
@video(https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4)
```

@video(https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4)

上面这个就是真实可播放的视频，点一下试试。

## 三、购买链接按钮

写测评要放购买链接时，用这个写法会生成一个按钮，比普通链接醒目：

```
@buy(查看当前价格 | https://你的推广链接)
```

@buy(示例按钮：查看当前价格 | https://example.com)

以后注册了京东联盟或淘宝客，把中间换成你的推广链接就行。

<div class="verdict">
<p><strong>一句话记住</strong>：图片和视频文件放进 <code>static</code> 里对应的文件夹，文章里写一行 <code>![]( )</code> 或 <code>@video( )</code>；B站和 YouTube 直接贴网址。写完生成网站，就能看到效果。</p>
</div>
