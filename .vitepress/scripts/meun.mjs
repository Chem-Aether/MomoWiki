import fs from 'fs';
import path from 'path'

function firstPageLink(item) {
  if (item.link) return item.link;
  for (const child of item.items || []) {
    const link = firstPageLink(child);
    if (link) return link;
  }
}

export function buildCourseSidebars(dirPath) {
  const category = buildDirectoryTree(dirPath);
  const categoryPath = '/' + dirPath.replace(/\\/g, '/').replace(/^\.\//, '');
  const courses = fs.readdirSync(dirPath, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name !== 'public');
  const sidebars = {};

  sidebars[categoryPath + '/'] = [{
    text: category.text,
    link: category.link,
    items: category.items.map(item => ({ text: item.text, link: firstPageLink(item) }))
  }];

  for (const course of courses) {
    const coursePath = path.join(dirPath, course.name);
    const tree = buildDirectoryTree(coursePath);
    sidebars[categoryPath + '/' + course.name + '/'] = [
      { text: '返回' + category.text, link: category.link },
      { ...tree, collapsed: false }
    ];
  }

  return sidebars;
}


// 指定目录路径
export function buildDirectoryTree(dirPath) {
  const tree = {
    text: path.basename(dirPath).split('.').length > 1 ? path.basename(dirPath).split('.')[1] : path.basename(dirPath),
    collapsed: true,
    items: []
  };

  const paths = fs.readdirSync(dirPath).sort((a, b) => {
    const A = Number(a.split('.')[0]) ?Number(a.split('.')[0]) :0;
    const B = Number(b.split('.')[0]) ?Number(b.split('.')[0]) :0;
    // console.log(A,B)
    return A-B;
  });;



  for (const item of paths) {
    const itemPath = path.join(dirPath, item);
    const stat = fs.statSync(itemPath);
    //如果是文件夹
    if (stat.isDirectory()) {
      if (item !== "public"){
        tree.items.push(buildDirectoryTree(itemPath));
      }
    } 
    //如果是文件 
    else if(item != 'index.md' && (item.split('.').slice(-1)[0] == 'md') ) {
      tree.items.push({
        //去除扩展名
        text: item.split('.').length > 1 ? 
              item.split('.').slice(1, -1).join('.') : 
              item.split('.'),
        //转换文件路径格式
        link: '/' + itemPath.replace(/\\/g,'/'),
      });
    }
    //为index文件创建链接
    else if(item == 'index.md') {
        tree.link = '/' + itemPath.replace(/\\/g,'/');
        // console.log(itemPath);
    }
  }
  // console.log(typeof(tree));
  return tree;
}

