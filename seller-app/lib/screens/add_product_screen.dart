import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';
import 'dart:io';
import 'package:image_picker/image_picker.dart';
import '../api_config.dart';
import '../theme/app_theme.dart';

class AddProductScreen extends StatefulWidget {
  final bool isEditing;
  final Map<String, dynamic>? product;
  const AddProductScreen({super.key, this.isEditing = false, this.product});

  @override
  State<AddProductScreen> createState() => _AddProductScreenState();
}

class _AddProductScreenState extends State<AddProductScreen> {
  final List<String> _selectedSizes = [];
  final Map<String, TextEditingController> _sizeStockControllers = {};
  List<String> _categories = ['+ Add New Category'];
  String _selectedCategory = '+ Add New Category';

  final List<XFile> _productImageFiles = [];
  final List<Uint8List> _productImageBytesList = [];
  final List<String> _existingImageUrls = [];
  final List<String> _existingMediaIds = [];
  XFile? _productVideoFile;
  Uint8List? _productVideoBytes;
  int? _productVideoSizeBytes;
  String? _existingVideoUrl;
  String? _existingVideoMediaId;
  String _uploadStatusText = '';
  XFile? _categoryImageFile;
  Uint8List? _categoryImageBytes;

  bool _isOfferProduct = false;
  String _selectedOfferType = 'COMBO300';
  bool _isLoading = false;

  final TextEditingController _nameController = TextEditingController();
  final TextEditingController _descController = TextEditingController();
  final TextEditingController _priceController = TextEditingController();
  final TextEditingController _originalPriceController = TextEditingController();
  final TextEditingController _customSizeController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _fetchCategories();

    if (widget.isEditing && widget.product != null) {
      _nameController.text = widget.product!['name'] ?? '';
      _descController.text = widget.product!['description'] ?? '';
      _priceController.text = widget.product!['price']?.toString() ?? '';
      _originalPriceController.text = widget.product!['originalPrice']?.toString() ?? '';
      _selectedCategory = widget.product!['category'] ?? '';

      if (widget.product!['images'] != null && widget.product!['images'] is List) {
        final rawImgs = widget.product!['images'] as List;
        for (var img in rawImgs) {
          if (img != null && img.toString().isNotEmpty) {
            _existingImageUrls.add(img.toString());
          }
        }
      }
      if (_existingImageUrls.isEmpty &&
          widget.product!['image'] != null &&
          widget.product!['image'].toString().isNotEmpty) {
        _existingImageUrls.add(widget.product!['image'].toString());
      }
      if (widget.product!['mediaIds'] is List) {
        for (var m in widget.product!['mediaIds']) {
          if (m is Map && m['_id'] != null) {
            _existingMediaIds.add(m['_id'].toString());
          } else if (m != null && m.toString().isNotEmpty) {
            _existingMediaIds.add(m.toString());
          }
        }
      }
      if (widget.product!['video'] != null && widget.product!['video'].toString().isNotEmpty) {
        _existingVideoUrl = widget.product!['video'].toString();
      }
      if (widget.product!['videoMediaId'] != null) {
        final vId = widget.product!['videoMediaId'];
        _existingVideoMediaId = vId is Map ? vId['_id']?.toString() : vId.toString();
      }

      final combo = widget.product!['combo_group'];
      if (combo != null && combo != 'null' && combo.toString().isNotEmpty) {
        _isOfferProduct = true;
        _selectedOfferType = combo.toString();
      }
      if (widget.product!['sizes'] != null) {
        final rawSizes = widget.product!['sizes'];
        if (rawSizes is List) {
          for (var item in rawSizes) {
            if (item is String) {
              if (!_selectedSizes.contains(item)) _selectedSizes.add(item);
              _sizeStockControllers[item] = TextEditingController(text: '0');
            } else if (item is Map) {
              final size = item['size']?.toString() ?? '';
              final stock = item['stock']?.toString() ?? '0';
              if (size.isNotEmpty) {
                if (!_selectedSizes.contains(size)) _selectedSizes.add(size);
                _sizeStockControllers[size] = TextEditingController(text: stock);
              }
            }
          }
        }
      }
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _descController.dispose();
    _priceController.dispose();
    _originalPriceController.dispose();
    _customSizeController.dispose();
    _sizeStockControllers.forEach((_, c) => c.dispose());
    super.dispose();
  }

  Future<void> _fetchCategories() async {
    try {
      final response = await http.get(Uri.parse('${ApiConfig.baseUrl}/api/categories'));
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        if (mounted) {
          setState(() {
            _categories = data.map((c) => c['name'] as String).toList();
            _categories.add('+ Add New Category');
            if (_selectedCategory == '+ Add New Category' || _selectedCategory.isEmpty) {
              if (_categories.length > 1) {
                _selectedCategory = _categories[0];
              } else {
                _selectedCategory = '+ Add New Category';
              }
            } else if (!_categories.contains(_selectedCategory) && _selectedCategory.isNotEmpty) {
              _categories.insert(0, _selectedCategory);
            }
          });
        }
      }
    } catch (e) {
      debugPrint('Error fetching categories: $e');
      if (mounted) {
        setState(() {
          if (!_categories.contains('+ Add New Category')) {
            _categories = ['+ Add New Category'];
          }
          _selectedCategory = '+ Add New Category';
        });
      }
    }
  }

  Future<void> _pickProductImages() async {
    final ImagePicker picker = ImagePicker();
    try {
      final List<XFile> selected = await picker.pickMultiImage();
      if (selected.isNotEmpty) {
        for (var image in selected) {
          final bytes = await image.readAsBytes();
          if (mounted) {
            setState(() {
              _productImageFiles.add(image);
              _productImageBytesList.add(bytes);
            });
          }
        }
      }
    } catch (e) {
      final XFile? single = await picker.pickImage(source: ImageSource.gallery);
      if (single != null) {
        final bytes = await single.readAsBytes();
        if (mounted) {
          setState(() {
            _productImageFiles.add(single);
            _productImageBytesList.add(bytes);
          });
        }
      }
    }
  }

  Future<void> _pickProductVideo() async {
    final ImagePicker picker = ImagePicker();
    try {
      final XFile? video = await picker.pickVideo(source: ImageSource.gallery);
      if (video != null) {
        final int fileSize = await video.length();
        Uint8List? webBytes;
        if (kIsWeb) {
          webBytes = await video.readAsBytes();
        }
        if (mounted) {
          setState(() {
            _productVideoFile = video;
            _productVideoBytes = webBytes;
            _productVideoSizeBytes = fileSize;
          });
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not pick video: $e')),
        );
      }
    }
  }

  String _formatFileSize(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(2)} MB';
  }

  Future<void> _publishProduct() async {
    if (_nameController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a product name')),
      );
      return;
    }

    if (_priceController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a product price')),
      );
      return;
    }

    if (_descController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a product description')),
      );
      return;
    }

    if (_selectedCategory.isEmpty || _selectedCategory == '+ Add New Category') {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select a valid category')),
      );
      return;
    }

    if (_existingImageUrls.isEmpty && _productImageFiles.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please add at least one product photo')),
      );
      return;
    }

    setState(() {
      _isLoading = true;
      _uploadStatusText = 'Uploading media to cloud storage...';
    });

    try {
      final List<String> finalImageUrls = List<String>.from(_existingImageUrls);
      final List<String> finalMediaIds = List<String>.from(_existingMediaIds);
      String? primaryThumbnailUrl;

      final String cleanProductName = _nameController.text.trim();

      if (_productImageFiles.isNotEmpty && _productImageBytesList.isNotEmpty) {
        for (int i = 0; i < _productImageFiles.length; i++) {
          setState(() {
            _uploadStatusText = 'Uploading photo ${i + 1} of ${_productImageFiles.length}...';
          });
          final uploadUri = Uri.parse('${ApiConfig.baseUrl}/api/upload');
          final request = http.MultipartRequest('POST', uploadUri);
          request.fields['mediaType'] = 'product';
          request.fields['category'] = _selectedCategory;
          request.fields['productName'] = cleanProductName;

          if (!kIsWeb && _productImageFiles[i].path.isNotEmpty) {
            request.files.add(
              await http.MultipartFile.fromPath(
                'image',
                _productImageFiles[i].path,
                filename: _productImageFiles[i].name,
              ),
            );
          } else {
            request.files.add(
              http.MultipartFile.fromBytes(
                'image',
                _productImageBytesList[i],
                filename: _productImageFiles[i].name,
              ),
            );
          }

          final streamedResponse = await request.send().timeout(const Duration(seconds: 60));
          final uploadResponse = await http.Response.fromStream(streamedResponse);

          if (uploadResponse.statusCode == 201 || uploadResponse.statusCode == 200) {
            final uploadData = jsonDecode(uploadResponse.body);
            final imgUrl = uploadData['mediaUrl'] ?? uploadData['imageUrl'];
            if (imgUrl != null) {
              finalImageUrls.add(imgUrl.toString());
            }
            if (uploadData['mediaId'] != null) {
              finalMediaIds.add(uploadData['mediaId'].toString());
            } else if (uploadData['media'] is Map && uploadData['media']['_id'] != null) {
              finalMediaIds.add(uploadData['media']['_id'].toString());
            }
            if (primaryThumbnailUrl == null &&
                uploadData['media'] is Map &&
                uploadData['media']['thumbnailUrl'] != null) {
              primaryThumbnailUrl = uploadData['media']['thumbnailUrl'].toString();
            }
          } else {
            String errDetail = 'Image ${i + 1} upload failed (${uploadResponse.statusCode})';
            try {
              final parsed = jsonDecode(uploadResponse.body);
              if (parsed is Map && parsed['message'] != null) {
                errDetail = parsed['message'].toString();
              }
            } catch (_) {}
            throw Exception(errDetail);
          }
        }
      }

      String? finalVideoUrl = _existingVideoUrl;
      String? finalVideoMediaId = _existingVideoMediaId;
      if (_productVideoFile != null) {
        setState(() {
          _uploadStatusText = 'Uploading product video...';
        });
        final uploadUri = Uri.parse('${ApiConfig.baseUrl}/api/upload');
        final request = http.MultipartRequest('POST', uploadUri);
        request.fields['mediaType'] = 'video';
        request.fields['category'] = _selectedCategory;
        request.fields['productName'] = cleanProductName;

        String videoFileName = _productVideoFile!.name;
        if (!videoFileName.contains('.')) {
          videoFileName = '$videoFileName.mp4';
        }

        if (!kIsWeb && _productVideoFile!.path.isNotEmpty) {
          request.files.add(
            await http.MultipartFile.fromPath(
              'video',
              _productVideoFile!.path,
              filename: videoFileName,
            ),
          );
        } else if (_productVideoBytes != null) {
          request.files.add(
            http.MultipartFile.fromBytes(
              'video',
              _productVideoBytes!,
              filename: videoFileName,
            ),
          );
        }

        final streamedResponse = await request.send().timeout(const Duration(minutes: 3));
        final uploadResponse = await http.Response.fromStream(streamedResponse);
        if (uploadResponse.statusCode == 201 || uploadResponse.statusCode == 200) {
          final uploadData = jsonDecode(uploadResponse.body);
          finalVideoUrl = (uploadData['mediaUrl'] ?? uploadData['imageUrl'])?.toString();
          if (uploadData['mediaId'] != null) {
            finalVideoMediaId = uploadData['mediaId'].toString();
          } else if (uploadData['media'] is Map && uploadData['media']['_id'] != null) {
            finalVideoMediaId = uploadData['media']['_id'].toString();
          }
        } else {
          String errDetail = 'Video upload failed (${uploadResponse.statusCode})';
          try {
            final parsed = jsonDecode(uploadResponse.body);
            if (parsed is Map && parsed['message'] != null) {
              errDetail = parsed['message'].toString();
            }
          } catch (_) {}
          throw Exception(errDetail);
        }
      }

      setState(() {
        _uploadStatusText = 'Saving product...';
      });

      final primaryImageUrl = finalImageUrls.first;

      final url = widget.isEditing
          ? '${ApiConfig.baseUrl}/api/products/${widget.product!['_id']}'
          : '${ApiConfig.baseUrl}/api/products';

      final sizesPayload = _selectedSizes.map((size) {
        final stockVal = int.tryParse(_sizeStockControllers[size]?.text ?? '0') ?? 0;
        return {
          'size': size,
          'stock': stockVal,
        };
      }).toList();

      final payload = {
        'name': _nameController.text,
        'description': _descController.text,
        'price': int.tryParse(_priceController.text) ?? 0,
        'originalPrice': int.tryParse(_originalPriceController.text) ?? 0,
        'category': _selectedCategory,
        'sizes': sizesPayload,
        'image': primaryImageUrl,
        'images': finalImageUrls,
        if (primaryThumbnailUrl != null) 'thumbnailUrl': primaryThumbnailUrl,
        'mediaIds': finalMediaIds,
        'video': finalVideoUrl ?? '',
        'videoMediaId': finalVideoMediaId,
        'combo_group': _isOfferProduct ? _selectedOfferType : null,
      };

      final response = widget.isEditing
          ? await http.put(
              Uri.parse(url),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode(payload),
            )
          : await http.post(
              Uri.parse(url),
              headers: {'Content-Type': 'application/json'},
              body: jsonEncode(payload),
            );

      if (response.statusCode == 201 || response.statusCode == 200) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(widget.isEditing ? 'Product updated' : 'Product published')),
          );
          Navigator.pop(context, true);
        }
      } else {
        String errMsg = 'Failed to save product';
        try {
          final decoded = jsonDecode(response.body);
          if (decoded is Map && decoded.containsKey('message')) {
            errMsg = decoded['message'];
          } else if (decoded is Map && decoded.containsKey('error')) {
            errMsg = decoded['error'];
          }
        } catch (_) {}
        throw Exception(errMsg);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: $e'), backgroundColor: AppColors.danger),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        elevation: 0,
        title: Text(widget.isEditing ? 'Edit Product' : 'New Product'),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.borderSubtle),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 18, 16, 36),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _sectionCard(child: _buildMediaSection()),
            const SizedBox(height: 14),
            _sectionCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Product Details',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.ink),
                  ),
                  const SizedBox(height: 14),
                  _buildTextField('Product name', 'e.g. Linen Casual Shirt', controller: _nameController),
                  const SizedBox(height: 14),
                  _buildCategoryDropdown(),
                  const SizedBox(height: 14),
                  _buildTextField(
                    'Description',
                    'Fabric, fit, and care details...',
                    maxLines: 4,
                    controller: _descController,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            _sectionCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Pricing & Offers',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.ink),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: _buildTextField('Selling price (₹)', '999',
                            controller: _priceController, isNumber: true),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildTextField('Original MRP (₹)', '1499',
                            controller: _originalPriceController, isNumber: true),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  _buildOfferSection(),
                ],
              ),
            ),
            const SizedBox(height: 14),
            _sectionCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Sizes & Stock',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.ink),
                  ),
                  const SizedBox(height: 12),
                  _buildSizeSelector(),
                ],
              ),
            ),
            const SizedBox(height: 22),
            SizedBox(
              width: double.infinity,
              height: 50,
              child: ElevatedButton(
                onPressed: _isLoading ? null : _publishProduct,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.ink,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  elevation: 0,
                ),
                child: _isLoading
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                      )
                    : Text(
                        widget.isEditing ? 'Save Changes' : 'Publish Product',
                        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _sectionCard({required Widget child}) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: child,
    );
  }

  Widget _buildOfferSection() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.canvas,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: _isOfferProduct ? AppColors.ink : AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Row(
                children: [
                  Icon(Icons.local_offer_outlined, size: 18, color: AppColors.ink),
                  SizedBox(width: 8),
                  Text(
                    'Include in combo offer',
                    style: TextStyle(fontWeight: FontWeight.w500, fontSize: 14, color: AppColors.ink),
                  ),
                ],
              ),
              Switch(
                value: _isOfferProduct,
                activeTrackColor: AppColors.ink,
                activeThumbColor: Colors.white,
                onChanged: (value) {
                  setState(() {
                    _isOfferProduct = value;
                    if (_isOfferProduct) {
                      _priceController.text = _selectedOfferType == 'COMBO300' ? '300' : '200';
                    }
                  });
                },
              ),
            ],
          ),
          if (_isOfferProduct) ...[
            const Divider(height: 18),
            const Text(
              'Offer group',
              style: TextStyle(fontWeight: FontWeight.w500, fontSize: 12, color: AppColors.inkSecondary),
            ),
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                color: AppColors.surface,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: AppColors.border),
              ),
              child: DropdownButtonHideUnderline(
                child: DropdownButton<String>(
                  isExpanded: true,
                  value: _selectedOfferType,
                  style: const TextStyle(color: AppColors.ink, fontSize: 13),
                  items: const [
                    DropdownMenuItem(
                      value: 'COMBO300',
                      child: Text('4 Shirts for ₹999 (₹300 item)'),
                    ),
                    DropdownMenuItem(
                      value: 'COMBO200',
                      child: Text('3 Shirts for ₹500 (₹200 item)'),
                    ),
                  ],
                  onChanged: (value) {
                    if (value != null) {
                      setState(() {
                        _selectedOfferType = value;
                        _priceController.text = _selectedOfferType == 'COMBO300' ? '300' : '200';
                      });
                    }
                  },
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildMediaSection() {
    final totalImagesCount = _existingImageUrls.length + _productImageFiles.length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Media',
              style: TextStyle(fontWeight: FontWeight.w600, fontSize: 15, color: AppColors.ink),
            ),
            Text(
              '$totalImagesCount ${totalImagesCount == 1 ? 'photo' : 'photos'}',
              style: const TextStyle(color: AppColors.inkMuted, fontSize: 12, fontWeight: FontWeight.w500),
            ),
          ],
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 132,
          child: ListView(
            scrollDirection: Axis.horizontal,
            children: [
              ...List.generate(_existingImageUrls.length, (index) {
                final url = resolveMediaUrl(_existingImageUrls[index]);
                return Container(
                  width: 106,
                  margin: const EdgeInsets.only(right: 10),
                  child: Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.network(
                          url,
                          width: 106,
                          height: 132,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(
                            color: AppColors.surfaceSubtle,
                            child: const Center(
                              child: Icon(Icons.broken_image_outlined, color: AppColors.inkMuted),
                            ),
                          ),
                        ),
                      ),
                      if (index == 0 && _productImageFiles.isEmpty)
                        Positioned(
                          top: 6,
                          left: 6,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.72),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: const Text(
                              'Cover',
                              style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w500),
                            ),
                          ),
                        ),
                      Positioned(
                        top: 6,
                        right: 6,
                        child: GestureDetector(
                          onTap: () => setState(() => _existingImageUrls.removeAt(index)),
                          child: Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.65),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.close_rounded, color: Colors.white, size: 13),
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
              ...List.generate(_productImageFiles.length, (index) {
                final file = _productImageFiles[index];
                final bytes = _productImageBytesList[index];
                final isMain = _existingImageUrls.isEmpty && index == 0;

                return Container(
                  width: 106,
                  margin: const EdgeInsets.only(right: 10),
                  child: Stack(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: kIsWeb
                            ? Image.memory(bytes, width: 106, height: 132, fit: BoxFit.cover)
                            : Image.file(File(file.path), width: 106, height: 132, fit: BoxFit.cover),
                      ),
                      if (isMain)
                        Positioned(
                          top: 6,
                          left: 6,
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.72),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: const Text(
                              'Cover',
                              style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w500),
                            ),
                          ),
                        ),
                      Positioned(
                        top: 6,
                        right: 6,
                        child: GestureDetector(
                          onTap: () {
                            setState(() {
                              _productImageFiles.removeAt(index);
                              _productImageBytesList.removeAt(index);
                            });
                          },
                          child: Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.65),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.close_rounded, color: Colors.white, size: 13),
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
              InkWell(
                onTap: _pickProductImages,
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  width: 106,
                  height: 132,
                  decoration: BoxDecoration(
                    color: AppColors.surfaceSubtle,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: const Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.add_photo_alternate_outlined, size: 24, color: AppColors.ink),
                      SizedBox(height: 6),
                      Text(
                        'Add Photos',
                        style: TextStyle(color: AppColors.ink, fontWeight: FontWeight.w600, fontSize: 12),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Multiple',
                        style: TextStyle(color: AppColors.inkMuted, fontSize: 10),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        // Optional Product Video Picker
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            color: AppColors.canvas,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border),
          ),
          child: Row(
            children: [
              const Icon(Icons.videocam_outlined, color: AppColors.inkSecondary, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _productVideoFile != null
                          ? _productVideoFile!.name
                          : (_existingVideoUrl != null && _existingVideoUrl!.isNotEmpty)
                              ? 'Product video attached'
                              : 'Product video (optional)',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w500,
                        fontSize: 13,
                        color: AppColors.ink,
                      ),
                    ),
                    Text(
                      _productVideoSizeBytes != null
                          ? _formatFileSize(_productVideoSizeBytes!)
                          : 'MP4, MOV, or WebM',
                      style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                    ),
                  ],
                ),
              ),
              if (_productVideoFile != null ||
                  (_existingVideoUrl != null && _existingVideoUrl!.isNotEmpty))
                IconButton(
                  tooltip: 'Remove Video',
                  onPressed: () {
                    setState(() {
                      _productVideoFile = null;
                      _productVideoBytes = null;
                      _productVideoSizeBytes = null;
                      _existingVideoUrl = null;
                      _existingVideoMediaId = null;
                    });
                  },
                  icon: const Icon(Icons.close_rounded, color: AppColors.danger, size: 18),
                ),
              TextButton(
                onPressed: _pickProductVideo,
                style: TextButton.styleFrom(foregroundColor: AppColors.ink),
                child: Text(
                  (_productVideoFile != null ||
                          (_existingVideoUrl != null && _existingVideoUrl!.isNotEmpty))
                      ? 'Replace'
                      : 'Add',
                  style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                ),
              ),
            ],
          ),
        ),
        if (_isLoading && _uploadStatusText.isNotEmpty) ...[
          const SizedBox(height: 12),
          Row(
            children: [
              const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2)),
              const SizedBox(width: 10),
              Text(
                _uploadStatusText,
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: AppColors.inkSecondary),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildTextField(
    String label,
    String hint, {
    int maxLines = 1,
    TextEditingController? controller,
    bool isNumber = false,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(fontWeight: FontWeight.w500, fontSize: 12, color: AppColors.inkSecondary),
        ),
        const SizedBox(height: 6),
        TextField(
          controller: controller,
          maxLines: maxLines,
          keyboardType: isNumber ? TextInputType.number : TextInputType.text,
          style: const TextStyle(fontSize: 14, color: AppColors.ink),
          decoration: AppTheme.inputDecoration(hintText: hint),
        ),
      ],
    );
  }

  Widget _buildCategoryDropdown() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Category',
          style: TextStyle(fontWeight: FontWeight.w500, fontSize: 12, color: AppColors.inkSecondary),
        ),
        const SizedBox(height: 6),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              isExpanded: true,
              value: _categories.contains(_selectedCategory)
                  ? _selectedCategory
                  : (_categories.isNotEmpty ? _categories[0] : null),
              items: _categories.map((String value) {
                final isAdd = value == '+ Add New Category';
                return DropdownMenuItem<String>(
                  value: value,
                  child: Text(
                    value,
                    style: TextStyle(
                      fontSize: 14,
                      color: isAdd ? AppColors.ink : AppColors.ink,
                      fontWeight: isAdd ? FontWeight.w600 : FontWeight.w400,
                    ),
                  ),
                );
              }).toList(),
              onChanged: (String? newValue) {
                if (newValue == '+ Add New Category') {
                  _showAddCategoryDialog();
                } else if (newValue != null && newValue != '') {
                  setState(() {
                    _selectedCategory = newValue;
                  });
                }
              },
            ),
          ),
        ),
      ],
    );
  }

  void _showAddCategoryDialog() {
    final TextEditingController categoryController = TextEditingController();
    _categoryImageFile = null;
    _categoryImageBytes = null;
    bool isAddingCategory = false;
    String? errorMessage;

    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) {
          return AlertDialog(
            title: const Text('New category', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
            content: SizedBox(
              width: 340,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    TextField(
                      controller: categoryController,
                      onChanged: (_) {
                        if (errorMessage != null) {
                          setDialogState(() => errorMessage = null);
                        }
                      },
                      decoration: AppTheme.inputDecoration(hintText: 'Category name'),
                    ),
                    const SizedBox(height: 14),
                    InkWell(
                      onTap: () async {
                        final ImagePicker picker = ImagePicker();
                        final XFile? image = await picker.pickImage(source: ImageSource.gallery);
                        if (image != null) {
                          final bytes = await image.readAsBytes();
                          setDialogState(() {
                            _categoryImageFile = image;
                            _categoryImageBytes = bytes;
                            errorMessage = null;
                          });
                        }
                      },
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        width: double.infinity,
                        height: 120,
                        decoration: BoxDecoration(
                          color: AppColors.surfaceSubtle,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.border),
                        ),
                        child: isAddingCategory
                            ? const Center(
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)),
                                    SizedBox(height: 10),
                                    Text(
                                      'Uploading...',
                                      style: TextStyle(color: AppColors.inkSecondary, fontSize: 12),
                                    ),
                                  ],
                                ),
                              )
                            : (_categoryImageBytes != null
                                ? ClipRRect(
                                    borderRadius: BorderRadius.circular(10),
                                    child: Image.memory(
                                      _categoryImageBytes!,
                                      fit: BoxFit.cover,
                                      width: double.infinity,
                                    ),
                                  )
                                : const Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Icon(Icons.add_photo_alternate_outlined, size: 26, color: AppColors.inkSecondary),
                                      SizedBox(height: 6),
                                      Text(
                                        'Select cover image',
                                        style: TextStyle(color: AppColors.inkSecondary, fontSize: 12, fontWeight: FontWeight.w500),
                                      ),
                                    ],
                                  )),
                      ),
                    ),
                    if (errorMessage != null) ...[
                      const SizedBox(height: 12),
                      Text(
                        errorMessage!,
                        style: const TextStyle(color: AppColors.danger, fontSize: 12),
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ],
                ),
              ),
            ),
            actions: [
              TextButton(
                onPressed: isAddingCategory
                    ? null
                    : () {
                        setState(() {
                          _selectedCategory = _categories[0];
                          _categoryImageFile = null;
                          _categoryImageBytes = null;
                        });
                        Navigator.pop(context);
                      },
                child: const Text('Cancel', style: TextStyle(color: AppColors.inkSecondary)),
              ),
              ElevatedButton(
                onPressed: isAddingCategory
                    ? null
                    : () async {
                        if (categoryController.text.trim().isEmpty) {
                          setDialogState(() => errorMessage = 'Please enter a category name');
                          return;
                        }
                        if (_categoryImageBytes == null || _categoryImageFile == null) {
                          setDialogState(() => errorMessage = 'Please select a category image');
                          return;
                        }

                        setDialogState(() {
                          isAddingCategory = true;
                          errorMessage = null;
                        });
                        try {
                          final trimmedCatName = categoryController.text.trim();
                          final uploadUri = Uri.parse('${ApiConfig.baseUrl}/api/upload');
                          final request = http.MultipartRequest('POST', uploadUri);
                          request.fields['mediaType'] = 'category';
                          request.fields['category'] = trimmedCatName;
                          if (!kIsWeb && _categoryImageFile!.path.isNotEmpty) {
                            request.files.add(
                              await http.MultipartFile.fromPath(
                                'image',
                                _categoryImageFile!.path,
                                filename: _categoryImageFile!.name,
                              ),
                            );
                          } else {
                            request.files.add(
                              http.MultipartFile.fromBytes(
                                'image',
                                _categoryImageBytes!,
                                filename: _categoryImageFile!.name,
                              ),
                            );
                          }

                          final streamedResponse = await request.send().timeout(const Duration(seconds: 60));
                          final uploadResponse = await http.Response.fromStream(streamedResponse);

                          if (uploadResponse.statusCode == 201 || uploadResponse.statusCode == 200) {
                            final uploadData = jsonDecode(uploadResponse.body);
                            final imageUrl = uploadData['mediaUrl'] ?? uploadData['imageUrl'];
                            final mediaId = uploadData['mediaId'] ??
                                (uploadData['media'] is Map ? uploadData['media']['_id'] : null);

                            final response = await http.post(
                              Uri.parse('${ApiConfig.baseUrl}/api/categories'),
                              headers: {'Content-Type': 'application/json'},
                              body: jsonEncode({
                                'name': trimmedCatName,
                                'image': imageUrl,
                                if (mediaId != null) 'mediaId': mediaId.toString(),
                              }),
                            );

                            if (response.statusCode == 201) {
                              await _fetchCategories();
                              if (mounted) {
                                setState(() {
                                  _selectedCategory = trimmedCatName;
                                  _categoryImageFile = null;
                                  _categoryImageBytes = null;
                                });
                              }
                              if (context.mounted) Navigator.pop(context);
                            } else {
                              setDialogState(() {
                                errorMessage = 'Failed to create category (${response.statusCode})';
                              });
                            }
                          } else {
                            String errDetail = 'Image upload failed (${uploadResponse.statusCode})';
                            try {
                              final parsed = jsonDecode(uploadResponse.body);
                              if (parsed is Map && parsed['message'] != null) {
                                errDetail = parsed['message'].toString();
                              }
                            } catch (_) {}
                            setDialogState(() {
                              errorMessage = errDetail;
                            });
                          }
                        } catch (e) {
                          debugPrint('Error saving category: $e');
                          setDialogState(() {
                            errorMessage = 'Unable to connect to server';
                          });
                        } finally {
                          setDialogState(() => isAddingCategory = false);
                        }
                      },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.ink,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
                child: isAddingCategory
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                      )
                    : const Text('Add'),
              ),
            ],
          );
        },
      ),
    );
  }

  void _addCustomSize() {
    final newSize = _customSizeController.text.trim();
    if (newSize.isEmpty) return;

    if (_selectedSizes.contains(newSize)) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Size "$newSize" is already added')),
      );
      return;
    }

    setState(() {
      _selectedSizes.add(newSize);
      _sizeStockControllers[newSize] = TextEditingController(text: '0');
      _customSizeController.clear();
    });
  }

  Widget _buildSizeSelector() {
    const presetSizes = [
      'S-36', 'M-38', 'L-40', 'XL-42', 'XXL-44', 'XXXL-46',
      'Free Size', '28', '30', '32', '34', '36', '38',
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Standard sizes',
          style: TextStyle(fontWeight: FontWeight.w500, fontSize: 12, color: AppColors.inkSecondary),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: presetSizes.map((size) {
            final isSelected = _selectedSizes.contains(size);
            return GestureDetector(
              onTap: () {
                setState(() {
                  if (isSelected) {
                    _selectedSizes.remove(size);
                    _sizeStockControllers[size]?.dispose();
                    _sizeStockControllers.remove(size);
                  } else {
                    _selectedSizes.add(size);
                    _sizeStockControllers[size] = TextEditingController(text: '0');
                  }
                });
              },
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                decoration: BoxDecoration(
                  color: isSelected ? AppColors.ink : AppColors.surface,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: isSelected ? AppColors.ink : AppColors.border),
                ),
                child: Text(
                  size,
                  style: TextStyle(
                    color: isSelected ? Colors.white : AppColors.ink,
                    fontWeight: FontWeight.w500,
                    fontSize: 12,
                  ),
                ),
              ),
            );
          }).toList(),
        ),
        const SizedBox(height: 16),
        const Text(
          'Add custom size',
          style: TextStyle(fontWeight: FontWeight.w500, fontSize: 12, color: AppColors.inkSecondary),
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _customSizeController,
                style: const TextStyle(fontSize: 14),
                decoration: AppTheme.inputDecoration(hintText: 'e.g. 40, Custom'),
                onSubmitted: (_) => _addCustomSize(),
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              height: 46,
              child: ElevatedButton(
                onPressed: _addCustomSize,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.ink,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  elevation: 0,
                ),
                child: const Text('Add', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
              ),
            ),
          ],
        ),
        if (_selectedSizes.isNotEmpty) ...[
          const SizedBox(height: 18),
          const Divider(height: 1),
          const SizedBox(height: 14),
          Text(
            'Stock per size (${_selectedSizes.length})',
            style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: AppColors.ink),
          ),
          const SizedBox(height: 10),
          ..._selectedSizes.map((size) {
            if (!_sizeStockControllers.containsKey(size)) {
              _sizeStockControllers[size] = TextEditingController(text: '0');
            }
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                children: [
                  Container(
                    constraints: const BoxConstraints(minWidth: 74),
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 11),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceSubtle,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: AppColors.border),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      size,
                      style: const TextStyle(
                        color: AppColors.ink,
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextField(
                      controller: _sizeStockControllers[size],
                      keyboardType: TextInputType.number,
                      style: const TextStyle(fontSize: 14),
                      decoration: AppTheme.inputDecoration(
                        hintText: 'Quantity',
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () {
                      setState(() {
                        _selectedSizes.remove(size);
                        _sizeStockControllers[size]?.dispose();
                        _sizeStockControllers.remove(size);
                      });
                    },
                    icon: const Icon(Icons.close_rounded, size: 18, color: AppColors.inkMuted),
                  ),
                ],
              ),
            );
          }),
        ],
      ],
    );
  }
}
