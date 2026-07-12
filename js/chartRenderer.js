const ChartRenderer = {
    chartInstance: null,
    currentChartType: 'bar',  // 'bar' 或 'pie'

    init(domId) {
        const dom = document.getElementById(domId);
        if (!dom) throw new Error(`DOM element #${domId} not found`);
        if (this.chartInstance) {
            this.chartInstance.dispose();
        }
        this.chartInstance = echarts.init(dom);
        window.addEventListener('resize', () => {
            if (this.chartInstance) this.chartInstance.resize();
        });
        return this.chartInstance;
    },

    // 统一渲染方法
    render(data, type = 'bar') {
        this.currentChartType = type;
        if (type === 'bar') {
            this.renderBarChart(data);
        } else if (type === 'pie') {
            this.renderPieChart(data);
        } else {
            console.warn('未知图表类型，使用柱状图');
            this.renderBarChart(data);
        }
    },

    renderBarChart(data) {
        if (!this.chartInstance) {
            console.warn('图表未初始化');
            return;
        }
        const categories = data.map(item => item.name);
        const values = data.map(item => item.value);
        const colors = data.map(item => item.color);

        const option = {
            title: {
                text: '各簇像素数量分布（柱状图）',
                left: 'center',
                textStyle: { fontSize: 16, fontWeight: 400 }
            },
            tooltip: {
                trigger: 'axis',
                axisPointer: { type: 'shadow' },
                formatter: function(params) {
                    const p = params[0];
                    return `<strong>${p.name}</strong><br/>像素数量: ${p.value}`;
                }
            },
            xAxis: {
                type: 'category',
                data: categories,
                axisLabel: { interval: 0, rotate: 30 }
            },
            yAxis: {
                type: 'value',
                name: '像素数量'
            },
            series: [{
                name: '像素数量',
                type: 'bar',
                data: values,
                itemStyle: {
                    color: function(params) {
                        return colors[params.dataIndex] || '#5470c6';
                    }
                },
                barWidth: '50%'
            }]
        };
        this.chartInstance.setOption(option, true);
        this.chartInstance.resize();
    },

    renderPieChart(data) {
        if (!this.chartInstance) {
            console.warn('图表未初始化');
            return;
        }
        // 饼图数据格式
        const pieData = data.map(item => ({
            name: item.name,
            value: item.value,
            itemStyle: { color: item.color }
        }));

        const option = {
            title: {
                text: '各簇像素占比（饼图）',
                left: 'center',
                textStyle: { fontSize: 16, fontWeight: 400 }
            },
            tooltip: {
                trigger: 'item',
                formatter: '{a} <br/>{b}: {c} ({d}%)'
            },
            legend: {
                orient: 'vertical',
                left: 'left',
                data: data.map(d => d.name)
            },
            series: [{
                name: '像素占比',
                type: 'pie',
                radius: ['40%', '70%'],
                avoidLabelOverlap: false,
                itemStyle: {
                    borderRadius: 10,
                    borderColor: '#fff',
                    borderWidth: 2
                },
                label: {
                    show: true,
                    formatter: '{b}\n{d}%'
                },
                emphasis: {
                    label: {
                        show: true,
                        fontSize: 14,
                        fontWeight: 'bold'
                    }
                },
                data: pieData
            }]
        };
        this.chartInstance.setOption(option, true);
        this.chartInstance.resize();
    },

    clear() {
        if (this.chartInstance) {
            this.chartInstance.clear();
        }
    }
};